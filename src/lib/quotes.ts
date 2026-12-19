import { asc, count, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, leads, QUOTE_STATUSES, quoteLines, quotes } from "@/db/schema";
import { totalsFromSubtotal } from "@/lib/money";

export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export function isQuoteStatus(v: unknown): v is QuoteStatus {
  return typeof v === "string" && (QUOTE_STATUSES as readonly string[]).includes(v);
}

// סכום ביניים באגורות, מחושב במסד עם אותו עיגול כמו lineAgorot.
// מזהה ההצעה כתוב במפורש עם שם הטבלה, כדי שלא יתפרש כעמודה של quote_lines.
const subtotalSql = sql<number>`(select coalesce(sum(round(${quoteLines.quantity} * ${quoteLines.unitPrice} * 100)), 0)::int
  from ${quoteLines} where ${quoteLines.quoteId} = ${sql.raw('"quotes"."id"')})`;

const summaryFields = {
  id: quotes.id,
  number: quotes.number,
  issuedOn: quotes.issuedOn,
  validUntil: quotes.validUntil,
  status: quotes.status,
  vatRate: quotes.vatRate,
  customerId: quotes.customerId,
  customerName: customers.name,
  subtotal: subtotalSql,
};

function withTotals<T extends { subtotal: number; vatRate: string }>(rows: T[]) {
  return rows.map((r) => ({ ...r, ...totalsFromSubtotal(r.subtotal, r.vatRate) }));
}

export async function listQuotes(status?: QuoteStatus) {
  const rows = await db
    .select(summaryFields)
    .from(quotes)
    .innerJoin(customers, eq(customers.id, quotes.customerId))
    .where(status ? eq(quotes.status, status) : undefined)
    .orderBy(desc(sql`${quotes.number}::int`));
  return withTotals(rows);
}

export async function quotesForCustomer(customerId: number) {
  const rows = await db
    .select({
      ...summaryFields,
      // תיאור השורה הראשונה, לעמודת "תיאור" ברשימת המסמכים.
      description: sql<string | null>`(select ${quoteLines.description} from ${quoteLines}
        where ${quoteLines.quoteId} = ${sql.raw('"quotes"."id"')} order by ${quoteLines.position}, ${quoteLines.id} limit 1)`,
    })
    .from(quotes)
    .innerJoin(customers, eq(customers.id, quotes.customerId))
    .where(eq(quotes.customerId, customerId))
    .orderBy(desc(quotes.issuedOn), desc(sql`${quotes.number}::int`));
  return withTotals(rows);
}

export async function quoteStatusCounts() {
  const rows = await db.select({ status: quotes.status, n: count() }).from(quotes).groupBy(quotes.status);
  const map = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<string, number>>;
  return { total: rows.reduce((s, r) => s + r.n, 0), byStatus: map };
}

export async function getQuote(id: number) {
  const [row] = await db
    .select({ quote: quotes, customerName: customers.name, leadName: leads.fullName })
    .from(quotes)
    .innerJoin(customers, eq(customers.id, quotes.customerId))
    .leftJoin(leads, eq(leads.id, quotes.leadId))
    .where(eq(quotes.id, id));
  if (!row) return null;

  const [lines, customerLeads] = await Promise.all([
    db.select().from(quoteLines).where(eq(quoteLines.quoteId, id)).orderBy(asc(quoteLines.position), asc(quoteLines.id)),
    leadsOfCustomer(row.quote.customerId),
  ]);
  return { ...row, lines, customerLeads };
}

export async function leadsOfCustomer(customerId: number) {
  return db
    .select({ id: leads.id, fullName: leads.fullName, receivedAt: leads.receivedAt })
    .from(leads)
    .where(eq(leads.customerId, customerId))
    .orderBy(desc(leads.receivedAt));
}

// לטופס הצעה חדשה: כל הלקוחות, וכל הלידים שכבר הומרו ללקוח.
export async function quoteFormOptions() {
  const [customerRows, leadRows] = await Promise.all([
    db.select({ id: customers.id, name: customers.name }).from(customers).orderBy(asc(customers.name)),
    db
      .select({ id: leads.id, fullName: leads.fullName, customerId: leads.customerId })
      .from(leads)
      .where(isNotNull(leads.customerId))
      .orderBy(desc(leads.receivedAt)),
  ]);
  return { customers: customerRows, leads: leadRows as { id: number; fullName: string; customerId: number }[] };
}
