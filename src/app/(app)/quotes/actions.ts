"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { db } from "@/db";
import { customers, leads, quoteLines, quotes } from "@/db/schema";
import { todayInIsrael } from "@/lib/format";
import { isQuoteStatus } from "@/lib/quotes";
import { FIRST_QUOTE_NUMBER, VAT_RATE } from "@/lib/settings";

export type FormState = { ok: boolean; message: string } | null;

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};

const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function positiveInt(fd: FormData, key: string) {
  const n = Number(fd.get(key));
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Invalid ${key}`);
  return n;
}

function optionalId(fd: FormData, key: string) {
  const raw = text(fd, key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : NaN;
}

async function assertUser() {
  if (!(await requireUser())) throw new Error("Unauthorized");
}

function revalidateQuote(id: number, customerId: number) {
  revalidatePath("/quotes");
  revalidatePath(`/quotes/${id}`);
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/");
}

type Details =
  | { error: string }
  | { issuedOn: string; validUntil: string | null; leadId: number | null; notes: string | null };

// פרטי ההצעה המשותפים ליצירה ולעריכה. הליד חייב להיות של אותו לקוח.
async function detailsFields(fd: FormData, customerId: number): Promise<Details> {
  const issuedOn = text(fd, "issuedOn") ?? todayInIsrael();
  if (!isIsoDate(issuedOn)) return { error: "תאריך ההצעה לא תקין." };
  const validUntil = text(fd, "validUntil");
  if (validUntil && !isIsoDate(validUntil)) return { error: "תאריך התוקף לא תקין." };
  if (validUntil && validUntil < issuedOn) return { error: "התוקף לא יכול להיות לפני תאריך ההצעה." };

  const leadId = optionalId(fd, "leadId");
  if (Number.isNaN(leadId)) return { error: "ליד לא תקין." };
  if (leadId) {
    const [lead] = await db
      .select({ id: leads.id })
      .from(leads)
      .where(and(eq(leads.id, leadId), eq(leads.customerId, customerId)));
    if (!lead) return { error: "הליד שנבחר לא שייך ללקוח הזה." };
  }
  return { issuedOn, validUntil, leadId, notes: text(fd, "notes") };
}

export async function createQuote(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const customerId = optionalId(fd, "customerId");
  if (!customerId) return { ok: false, message: "צריך לבחור לקוח." };
  const [customer] = await db.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId));
  if (!customer) return { ok: false, message: "הלקוח לא נמצא." };

  const d = await detailsFields(fd, customerId);
  if ("error" in d) return { ok: false, message: d.error };

  // מספר רץ: הגבוה ביותר + 1. אם שתי הצעות נוצרו באותו רגע, המספר הייחודי במסד חוסם כפילות ומנסים שוב.
  let id: number | null = null;
  for (let attempt = 0; attempt < 3 && id === null; attempt++) {
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${quotes.number}::int), ${FIRST_QUOTE_NUMBER - 1}) + 1` })
      .from(quotes);
    const rows = await db
      .insert(quotes)
      .values({ ...d, customerId, number: String(next), vatRate: String(VAT_RATE), status: "טיוטה" })
      .onConflictDoNothing({ target: quotes.number })
      .returning({ id: quotes.id });
    id = rows[0]?.id ?? null;
  }
  if (id === null) return { ok: false, message: "לא הצלחתי לתת מספר להצעה. נסי שוב." };

  revalidateQuote(id, customerId);
  redirect(`/quotes/${id}`);
}

export async function updateQuote(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "id");
  const [current] = await db.select({ customerId: quotes.customerId }).from(quotes).where(eq(quotes.id, id));
  if (!current) return { ok: false, message: "ההצעה לא נמצאה." };

  const status = fd.get("status");
  if (!isQuoteStatus(status)) return { ok: false, message: "סטטוס לא תקין." };
  const d = await detailsFields(fd, current.customerId);
  if ("error" in d) return { ok: false, message: d.error };

  await db.update(quotes).set({ ...d, status }).where(eq(quotes.id, id));
  revalidateQuote(id, current.customerId);
  return { ok: true, message: "נשמר." };
}

const MAX_LINES = 100;
const decimal2 = /^\d+(\.\d{1,2})?$/;

type LineInput = { description: string; quantity: string; unit: string | null; unitPrice: string };

function parseLines(raw: FormDataEntryValue | null): { error: string } | LineInput[] {
  let data: unknown;
  try {
    data = JSON.parse(typeof raw === "string" ? raw : "");
  } catch {
    return { error: "השורות לא נקראו. רענני את הדף ונסי שוב." };
  }
  if (!Array.isArray(data)) return { error: "השורות לא נקראו." };
  if (data.length > MAX_LINES) return { error: `אפשר עד ${MAX_LINES} שורות בהצעה.` };

  const out: LineInput[] = [];
  for (const [i, l] of data.entries()) {
    const n = i + 1;
    const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const description = str(l?.description);
    const quantity = str(l?.quantity);
    const unitPrice = str(l?.unitPrice);
    if (!description) return { error: `שורה ${n}: צריך תיאור.` };
    if (!decimal2.test(quantity) || Number(quantity) <= 0) return { error: `שורה ${n}: כמות לא תקינה.` };
    if (!decimal2.test(unitPrice)) return { error: `שורה ${n}: מחיר לא תקין (מספר עם עד 2 ספרות אחרי הנקודה).` };
    if (Number(quantity) >= 1e10 || Number(unitPrice) >= 1e10) return { error: `שורה ${n}: המספר גדול מדי.` };
    out.push({ description, quantity, unit: str(l?.unit) || null, unitPrice });
  }
  return out;
}

// שומר את כל השורות בבת אחת (מוחק ומכניס מחדש), רק בהצעה שבטיוטה.
export async function saveLines(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "id");
  const [current] = await db
    .select({ customerId: quotes.customerId, status: quotes.status })
    .from(quotes)
    .where(eq(quotes.id, id));
  if (!current) return { ok: false, message: "ההצעה לא נמצאה." };
  if (current.status !== "טיוטה") return { ok: false, message: "אפשר לערוך שורות רק בהצעה שבטיוטה." };

  const lines = parseLines(fd.get("lines"));
  if ("error" in lines) return { ok: false, message: lines.error };

  const del = db.delete(quoteLines).where(eq(quoteLines.quoteId, id));
  const touch = db.update(quotes).set({ updatedAt: new Date() }).where(eq(quotes.id, id));
  if (lines.length > 0) {
    const ins = db.insert(quoteLines).values(lines.map((l, i) => ({ ...l, quoteId: id, position: i })));
    await db.batch([del, ins, touch]);
  } else {
    await db.batch([del, touch]);
  }

  revalidateQuote(id, current.customerId);
  return { ok: true, message: "השורות נשמרו." };
}

// מחיקה רק לטיוטה: הצעה שנשלחה נשארת לתיעוד.
export async function deleteQuote(fd: FormData) {
  await assertUser();
  const id = positiveInt(fd, "id");
  const [row] = await db
    .delete(quotes)
    .where(and(eq(quotes.id, id), eq(quotes.status, "טיוטה")))
    .returning({ customerId: quotes.customerId });
  if (row) {
    revalidatePath("/quotes");
    revalidatePath(`/customers/${row.customerId}`);
    revalidatePath("/");
  }
  redirect(row ? `/customers/${row.customerId}` : `/quotes/${id}`);
}
