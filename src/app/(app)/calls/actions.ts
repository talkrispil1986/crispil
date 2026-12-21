"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth";
import { db } from "@/db";
import { CALL_KINDS, calls, contacts, leads } from "@/db/schema";

export type FormState = { ok: boolean; message: string } | null;

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
const optionalId = (fd: FormData, key: string) => {
  const n = Number(fd.get(key));
  return Number.isInteger(n) && n > 0 ? n : null;
};

async function assertUser() {
  if (!(await requireUser())) throw new Error("Unauthorized");
}

function refresh(customerId: number | null, leadId: number | null) {
  if (customerId) {
    revalidatePath(`/customers/${customerId}`);
    revalidatePath("/customers");
  }
  if (leadId) revalidatePath(`/leads/${leadId}`);
}

// הוספה (בלי id) או עריכה (עם id) של שיחה.
export async function saveCall(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = optionalId(fd, "id");
  let customerId = optionalId(fd, "customerId");
  const leadId = optionalId(fd, "leadId");
  if (!customerId && !leadId) return { ok: false, message: "חסר לקוח או ליד." };

  const date = text(fd, "date");
  const time = text(fd, "time");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "צריך תאריך." };
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return { ok: false, message: "צריך שעה." };
  const kind = text(fd, "kind") ?? "שיחת טלפון";
  if (!(CALL_KINDS as readonly string[]).includes(kind)) return { ok: false, message: "סוג השיחה לא תקין." };
  const summary = text(fd, "summary");
  if (!summary) return { ok: false, message: "צריך סיכום שיחה." };

  // שיחה בליד שכבר הומר נרשמת גם אצל הלקוח.
  if (leadId && !customerId) {
    const [l] = await db.select({ customerId: leads.customerId }).from(leads).where(eq(leads.id, leadId));
    if (!l) return { ok: false, message: "הליד לא נמצא." };
    customerId = l.customerId;
  }
  let contactId = optionalId(fd, "contactId");
  if (contactId) {
    const [c] = await db.select({ customerId: contacts.customerId }).from(contacts).where(eq(contacts.id, contactId));
    if (!c || c.customerId !== customerId) contactId = null;
  }

  const values = {
    occurredAt: sql`(${`${date} ${time}`}::timestamp at time zone 'Asia/Jerusalem')`,
    kind: kind as (typeof CALL_KINDS)[number],
    summary,
    contactId,
  };
  if (id) {
    await db
      .update(calls)
      .set({ ...values, updatedAt: new Date() })
      .where(
        and(
          eq(calls.id, id),
          customerId ? eq(calls.customerId, customerId) : and(eq(calls.leadId, leadId!), isNull(calls.customerId)),
        ),
      );
  } else {
    await db.insert(calls).values({ ...values, customerId, leadId });
  }
  refresh(customerId, leadId);
  return { ok: true, message: id ? "נשמר." : "השיחה נוספה." };
}

export async function deleteCall(fd: FormData) {
  await assertUser();
  const id = optionalId(fd, "id");
  if (!id) throw new Error("Invalid call id");
  const [row] = await db
    .delete(calls)
    .where(eq(calls.id, id))
    .returning({ customerId: calls.customerId, leadId: calls.leadId });
  if (row) refresh(row.customerId, row.leadId);
}
