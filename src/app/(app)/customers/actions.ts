"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { db } from "@/db";
import { contacts, customers, CUSTOMER_SOURCES, CUSTOMER_TYPES } from "@/db/schema";

export type FormState = { ok: boolean; message: string } | null;

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};

function positiveInt(fd: FormData, key: string) {
  const n = Number(fd.get(key));
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Invalid ${key}`);
  return n;
}

async function assertUser() {
  if (!(await requireUser())) throw new Error("Unauthorized");
}

type CustomerType = (typeof CUSTOMER_TYPES)[number];
type CustomerSource = (typeof CUSTOMER_SOURCES)[number];
type CustomerInput = {
  name: string;
  type: CustomerType | null;
  area: string | null;
  address: string | null;
  taxId: string | null;
  source: CustomerSource | null;
  notes: string | null;
};

function customerFields(fd: FormData): { error: string } | CustomerInput {
  const name = text(fd, "name");
  if (!name) return { error: "צריך שם ללקוח." };
  const type = text(fd, "type");
  if (type && !(CUSTOMER_TYPES as readonly string[]).includes(type)) return { error: "סוג לקוח לא תקין." };
  const source = text(fd, "source");
  if (source && !(CUSTOMER_SOURCES as readonly string[]).includes(source)) return { error: "מקור לא תקין." };
  const taxId = text(fd, "taxId");
  if (taxId && !/^\d{8,9}$/.test(taxId.replace(/[\s-]/g, ""))) return { error: "ח.פ. או עוסק מורשה: 8 או 9 ספרות." };
  return {
    name,
    type: type as CustomerType | null,
    area: text(fd, "area"),
    address: text(fd, "address"),
    taxId: taxId ? taxId.replace(/[\s-]/g, "") : null,
    source: source as CustomerSource | null,
    notes: text(fd, "notes"),
  };
}

type ContactInput = {
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  role: string | null;
  phone: string | null;
  email: string | null;
};

function contactFields(fd: FormData): { error: string } | ContactInput {
  const firstName = text(fd, "contactFirstName");
  const lastName = text(fd, "contactLastName");
  if (lastName && !firstName) return { error: "צריך שם פרטי לאיש הקשר." };
  const email = text(fd, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "כתובת המייל לא תקינה." };
  const name = [firstName, lastName].filter(Boolean).join(" ") || null;
  return { firstName, lastName, name, role: text(fd, "role"), phone: text(fd, "phone"), email };
}

export async function createCustomer(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const c = customerFields(fd);
  if ("error" in c) return { ok: false, message: c.error };
  const contact = contactFields(fd);
  if ("error" in contact) return { ok: false, message: contact.error };

  const [row] = await db.insert(customers).values(c).returning({ id: customers.id });
  if (contact.name) {
    await db.insert(contacts).values({ customerId: row.id, ...contact, name: contact.name });
  }

  revalidatePath("/customers");
  revalidatePath("/");
  redirect(`/customers/${row.id}`);
}

export async function updateCustomer(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "id");
  const c = customerFields(fd);
  if ("error" in c) return { ok: false, message: c.error };

  await db
    .update(customers)
    .set(c)
    .where(eq(customers.id, id));
  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  return { ok: true, message: "נשמר." };
}

export async function addContact(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const customerId = positiveInt(fd, "customerId");
  const contact = contactFields(fd);
  if ("error" in contact) return { ok: false, message: contact.error };
  if (!contact.name) return { ok: false, message: "צריך שם פרטי לאיש הקשר." };

  await db.insert(contacts).values({ customerId, ...contact, name: contact.name });
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");
  return { ok: true, message: "איש הקשר נוסף." };
}

export async function updateContact(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "contactId");
  const customerId = positiveInt(fd, "customerId");
  const contact = contactFields(fd);
  if ("error" in contact) return { ok: false, message: contact.error };
  if (!contact.name) return { ok: false, message: "צריך שם פרטי לאיש הקשר." };

  await db
    .update(contacts)
    .set({ ...contact, name: contact.name })
    .where(and(eq(contacts.id, id), eq(contacts.customerId, customerId)));
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");
  return { ok: true, message: "נשמר." };
}

export async function deleteContact(fd: FormData) {
  await assertUser();
  const id = positiveInt(fd, "contactId");
  const customerId = positiveInt(fd, "customerId");
  await db.delete(contacts).where(and(eq(contacts.id, id), eq(contacts.customerId, customerId)));
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/customers");
}

// הפעולה הבאה מול הלקוח: טקסט קצר ותאריך (אופציונלי). שניהם ריקים = אין פעולה מתוכננת.
export async function updateNextAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "id");
  const nextAction = text(fd, "nextAction");
  const nextActionOn = text(fd, "nextActionOn");
  if (nextActionOn && !/^\d{4}-\d{2}-\d{2}$/.test(nextActionOn)) return { ok: false, message: "תאריך לא תקין." };
  if (nextActionOn && !nextAction) return { ok: false, message: "כתבי מה הפעולה, לא רק מתי." };
  if (nextAction && nextAction.length > 120) return { ok: false, message: "עד 120 תווים." };

  await db.update(customers).set({ nextAction, nextActionOn }).where(eq(customers.id, id));
  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  return { ok: true, message: nextAction ? "נשמר." : "הפעולה נמחקה." };
}

// מתג "לקוח פעיל" בראש הכרטיס: כבוי = הלקוח בארכיון.
export async function setCustomerActive(id: number, active: boolean) {
  await assertUser();
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid id");
  await db.update(customers).set({ archived: !active }).where(eq(customers.id, id));
  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
}

// לשונית חשבונאות: מספר בהנהלת חשבונות ויתרת לקוח מהמערכת הקודמת.
export async function updateAccounting(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "id");
  const accountingRef = text(fd, "accountingRef");
  const raw = text(fd, "openingBalance")?.replace(/[,\s₪]/g, "") ?? null;
  if (raw !== null && !/^-?\d{1,10}(\.\d{1,2})?$/.test(raw)) return { ok: false, message: "יתרה: מספר, עד 2 ספרות אחרי הנקודה." };
  if (accountingRef && accountingRef.length > 40) return { ok: false, message: "מספר בהנהלת חשבונות: עד 40 תווים." };

  await db.update(customers).set({ accountingRef, openingBalance: raw }).where(eq(customers.id, id));
  revalidatePath(`/customers/${id}`);
  return { ok: true, message: "נשמר." };
}
