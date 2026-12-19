import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, jobs, leads, quoteLines, quotes } from "@/db/schema";

// כל הנתונים של מסך הבית. סכומים באגורות, כולל מע"מ.

// סה"כ הצעה כולל מע"מ: סכום השורות (באותו עיגול כמו lib/money) ועוד המע"מ, מעוגל.
const quoteTotalSql = sql<number>`round(
  (select coalesce(sum(round(${quoteLines.quantity} * ${quoteLines.unitPrice} * 100)), 0)
   from ${quoteLines} where ${quoteLines.quoteId} = ${sql.raw('"quotes"."id"')}) * (1 + ${quotes.vatRate} / 100)
)::bigint`;

const OPEN_LEAD = sql`${leads.status} not in ('נסגר', 'לא רלוונטי')`;

export async function dashboardKpis(today: string) {
  const {
    rows: [row],
  } = await db.execute<{
    new_leads: number;
    open_quotes: number;
    active_jobs: number;
    won: number;
    won_total: string;
    balance: string;
    late_leads: number;
    customers_attention: number;
    debtors: number;
  }>(sql`select
    (select count(*)::int from ${leads} where ${leads.status} = 'חדש') as new_leads,
    (select count(*)::int from ${quotes} where ${quotes.status} in ('טיוטה', 'נשלחה')) as open_quotes,
    (select count(*)::int from ${jobs} where ${jobs.status} in ('מתוכננת', 'בביצוע')) as active_jobs,
    (select count(*)::int from ${quotes} where ${quotes.status} = 'אושרה') as won,
    (select coalesce(sum(${quoteTotalSql}), 0) from ${quotes} where ${quotes.status} = 'אושרה') as won_total,
    (select coalesce(sum(${customers.openingBalance}), 0) from ${customers} where ${customers.openingBalance} > 0) as balance,
    (select count(*)::int from ${leads} where ${leads.nextFollowUp} < ${today} and ${OPEN_LEAD}) as late_leads,
    (select count(*)::int from ${customers} where not ${customers.archived} and (
       (${customers.nextActionOn} is not null and ${customers.nextActionOn} <= ${today})
       or exists (select 1 from ${quotes} where ${quotes.customerId} = ${sql.raw('"customers"."id"')}
                  and ${quotes.status} = 'נשלחה' and ${quotes.issuedOn} <= (${today}::date - 7)))) as customers_attention,
    (select count(*)::int from ${customers} where ${customers.openingBalance} > 0) as debtors`);
  return {
    newLeads: Number(row.new_leads),
    openQuotes: Number(row.open_quotes),
    activeJobs: Number(row.active_jobs),
    won: Number(row.won),
    wonTotal: Number(row.won_total),
    balanceAgorot: Math.round(Number(row.balance) * 100),
    lateLeads: Number(row.late_leads),
    customersAttention: Number(row.customers_attention),
    debtors: Number(row.debtors),
  };
}

export type TodayItem = { kind: "ליד" | "לקוח" | "עבודה"; title: string; note: string; href: string };

// מה מתוכנן להיום: מעקבי לידים, פעולות מול לקוחות ועבודות שמתחילות היום.
export async function todayItems(today: string): Promise<TodayItem[]> {
  const [leadRows, customerRows, jobRows] = await Promise.all([
    db
      .select({ id: leads.id, name: leads.fullName, summary: leads.callSummary })
      .from(leads)
      .where(and(eq(leads.nextFollowUp, today), OPEN_LEAD))
      .orderBy(asc(leads.fullName)),
    db
      .select({ id: customers.id, name: customers.name, action: customers.nextAction })
      .from(customers)
      .where(and(eq(customers.nextActionOn, today), eq(customers.archived, false)))
      .orderBy(asc(customers.name)),
    db
      .select({ id: jobs.id, name: jobs.name, customer: customers.name, location: jobs.location })
      .from(jobs)
      .innerJoin(customers, eq(customers.id, jobs.customerId))
      .where(eq(jobs.startsOn, today))
      .orderBy(asc(jobs.name)),
  ]);
  return [
    ...jobRows.map((j) => ({
      kind: "עבודה" as const,
      title: j.name,
      note: [j.customer, j.location].filter(Boolean).join(" – "),
      href: `/customers`,
    })),
    ...customerRows.map((c) => ({ kind: "לקוח" as const, title: c.action ?? "פעולה", note: c.name, href: `/customers/${c.id}` })),
    ...leadRows.map((l) => ({ kind: "ליד" as const, title: "מעקב ליד", note: l.name, href: `/leads/${l.id}` })),
  ];
}

export async function activeJobs() {
  return db
    .select({ id: jobs.id, name: jobs.name, status: jobs.status, customerId: customers.id, customer: customers.name })
    .from(jobs)
    .innerJoin(customers, eq(customers.id, jobs.customerId))
    .where(sql`${jobs.status} in ('מתוכננת', 'בביצוע')`)
    .orderBy(asc(jobs.startsOn))
    .limit(6);
}

// משפך: לידים → נוצר קשר → הצעה נשלחה → עסקה נסגרה.
export async function salesFunnel() {
  const {
    rows: [row],
  } = await db.execute<{ leads: number; contacted: number; sent: number; won: number }>(sql`select
    (select count(*)::int from ${leads}) as leads,
    (select count(*)::int from ${leads} where ${leads.status} in ('נוצר קשר', 'הצעה נשלחה', 'נסגר')) as contacted,
    (select count(*)::int from ${quotes} where ${quotes.status} in ('נשלחה', 'אושרה', 'נדחתה')) as sent,
    (select count(*)::int from ${quotes} where ${quotes.status} = 'אושרה') as won`);
  return [
    { label: "לידים", n: Number(row.leads) },
    { label: "נוצר קשר", n: Number(row.contacted) },
    { label: "הצעה נשלחה", n: Number(row.sent) },
    { label: "עסקה נסגרה", n: Number(row.won) },
  ];
}

// סכום ההצעות שאושרו בכל חודש (לפי תאריך ההצעה), ל-N החודשים האחרונים כולל הנוכחי.
export async function approvedByMonth(today: string, months: number) {
  const rows = await db.execute<{ month: string; total: string }>(sql`
    select to_char(date_trunc('month', ${quotes.issuedOn}), 'YYYY-MM') as month, sum(${quoteTotalSql}) as total
    from ${quotes}
    where ${quotes.status} = 'אושרה'
      and ${quotes.issuedOn} >= (date_trunc('month', ${today}::date) - make_interval(months => ${months - 1}))
    group by 1`);
  const byMonth = new Map(rows.rows.map((r) => [r.month, Number(r.total)]));
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (months - 1 - i), 1));
    const key = d.toISOString().slice(0, 7);
    return { month: key, agorot: byMonth.get(key) ?? 0 };
  });
}
