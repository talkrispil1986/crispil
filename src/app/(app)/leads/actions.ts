"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { db } from "@/db";
import { calls, contacts, customers, CUSTOMER_TYPES, leads } from "@/db/schema";
import { isLeadStatus } from "@/lib/leads";
import { todayInIsrael } from "@/lib/format";

export type FormState = { ok: boolean; message: string } | null;

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};

function leadId(fd: FormData) {
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid lead id");
  return id;
}

async function assertUser() {
  if (!(await requireUser())) throw new Error("Unauthorized");
}

export async function updateLead(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = leadId(fd);

  const status = fd.get("status");
  if (!isLeadStatus(status)) return { ok: false, message: "סטטוס לא תקין." };

  const nextFollowUp = text(fd, "nextFollowUp");
  if (nextFollowUp && !/^\d{4}-\d{2}-\d{2}$/.test(nextFollowUp)) {
    return { ok: false, message: "תאריך המעקב לא תקין." };
  }

  const serviceRaw = text(fd, "serviceId");
  const serviceId = serviceRaw ? Number(serviceRaw) : null;
  if (serviceId !== null && !Number.isInteger(serviceId)) return { ok: false, message: "שירות לא תקין." };

  await db
    .update(leads)
    .set({ status, nextFollowUp, serviceId, callSummary: text(fd, "callSummary") })
    .where(eq(leads.id, id));

  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true, message: "נשמר." };
}

export async function convertLead(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = leadId(fd);

  const name = text(fd, "customerName");
  if (!name) return { ok: false, message: "צריך שם ללקוח." };

  const type = text(fd, "customerType");
  if (type && !(CUSTOMER_TYPES as readonly string[]).includes(type)) {
    return { ok: false, message: "סוג לקוח לא תקין." };
  }

  const [lead] = await db.select().from(leads).where(eq(leads.id, id));
  if (!lead) return { ok: false, message: "הליד לא נמצא." };
  if (lead.customerId) return { ok: false, message: "הליד הזה כבר הומר ללקוח." };

  const [customer] = await db
    .insert(customers)
    .values({
      name,
      type: type as (typeof CUSTOMER_TYPES)[number] | null,
      area: text(fd, "area"),
      source: "ליד מהאתר",
      notes: lead.callSummary,
    })
    .returning({ id: customers.id });

  const contactFirst = text(fd, "contactFirstName");
  const contactLast = text(fd, "contactLastName");
  await db.insert(contacts).values({
    customerId: customer.id,
    firstName: contactFirst,
    lastName: contactLast,
    name: [contactFirst, contactLast].filter(Boolean).join(" ") || lead.fullName,
    role: text(fd, "contactRole"),
    phone: lead.phone,
    email: lead.email,
  });

  // מקשרים רק אם הליד עדיין לא קושר (הגנה מלחיצה כפולה).
  const linked = await db
    .update(leads)
    .set({ customerId: customer.id, status: "נסגר" })
    .where(and(eq(leads.id, id), isNull(leads.customerId)))
    .returning({ id: leads.id });

  if (linked.length === 0) {
    await db.delete(customers).where(eq(customers.id, customer.id));
    return { ok: false, message: "הליד הזה כבר הומר ללקוח." };
  }

  // השיחות שתועדו בליד עוברות ליומן של הלקוח החדש.
  await db.update(calls).set({ customerId: customer.id }).where(and(eq(calls.leadId, id), isNull(calls.customerId)));

  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true, message: "הלקוח נוצר והליד סומן כ\"נסגר\"." };
}

// מחיקת ליד. לקוח שנוצר ממנו נשאר, והצעות מחיר שקושרו אליו נשארות בלי קישור לליד.
export async function deleteLead(fd: FormData) {
  await assertUser();
  const id = leadId(fd);
  // שיחות של הליד שלא שייכות ללקוח נמחקות איתו. שיחות שכבר אצל לקוח נשארות.
  await db.delete(calls).where(and(eq(calls.leadId, id), isNull(calls.customerId)));
  await db.delete(leads).where(eq(leads.id, id));
  revalidatePath("/leads");
  revalidatePath("/");
  redirect("/leads");
}

// כפתורי "הצעד הבא" בכרטיס הליד: שינוי סטטוס בלחיצה אחת.
export async function setLeadStatus(fd: FormData) {
  await assertUser();
  const id = leadId(fd);
  const status = fd.get("status");
  if (!isLeadStatus(status)) throw new Error("Invalid status");
  await db.update(leads).set({ status, updatedAt: new Date() }).where(eq(leads.id, id));
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  revalidatePath("/");
}

// קביעת מעקב בעוד X ימים (לפי התאריך בישראל).
export async function setLeadFollowUp(fd: FormData) {
  await assertUser();
  const id = leadId(fd);
  const days = Number(fd.get("days"));
  if (!Number.isInteger(days) || days < 0 || days > 60) throw new Error("Invalid days");
  const d = new Date(`${todayInIsrael()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  await db
    .update(leads)
    .set({ nextFollowUp: d.toISOString().slice(0, 10), updatedAt: new Date() })
    .where(eq(leads.id, id));
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  revalidatePath("/");
}

// עריכת הפרטים שהגיעו מהטופס (שם, טלפון, מייל, הודעה). מקור הליד ושעת הקבלה לא נערכים.
export async function updateLeadDetails(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = leadId(fd);
  const fullName = text(fd, "fullName");
  if (!fullName) return { ok: false, message: "צריך שם." };
  let phone = text(fd, "phone")?.replace(/\D/g, "") ?? null;
  if (phone?.startsWith("972")) phone = `0${phone.slice(3)}`;
  if (phone && !/^0\d{8,9}$/.test(phone)) return { ok: false, message: "מספר הטלפון לא תקין." };
  const email = text(fd, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "כתובת המייל לא תקינה." };
  if (!phone && !email) return { ok: false, message: "צריך טלפון או מייל." };

  await db
    .update(leads)
    .set({ fullName, phone: phone || null, email, message: text(fd, "message"), updatedAt: new Date() })
    .where(eq(leads.id, id));
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  revalidatePath("/");
  return { ok: true, message: "נשמר." };
}
