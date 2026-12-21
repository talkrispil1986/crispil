import { and, asc, count, desc, eq, getTableColumns, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contacts, customers, CUSTOMER_TYPES, jobs, leads, quotes, services, calls } from "@/db/schema";

export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export function isCustomerType(v: unknown): v is CustomerType {
  return typeof v === "string" && (CUSTOMER_TYPES as readonly string[]).includes(v);
}

// מזהה הלקוח מהשאילתה החיצונית. Drizzle כותב עמודות בלי שם טבלה בשאילתה על טבלה אחת,
// ובתוך תת-שאילתה "id" היה מתפרש כעמודה של הטבלה הפנימית. לכן כותבים אותו במפורש.
const CID = sql.raw('"customers"."id"');

// עבודה "פעילה" = מתוכננת או בביצוע.
const activeJobSql = sql`${jobs.status} in ('מתוכננת', 'בביצוע')`;


// הפעילות האחרונה: העדכון המאוחר ביותר בלקוח, באנשי הקשר, בהצעות, בעבודות או בלידים שלו.
const lastActivity = sql<string>`greatest(
  ${customers.updatedAt},
  (select max(${contacts.updatedAt}) from ${contacts} where ${contacts.customerId} = ${CID}),
  (select max(${quotes.updatedAt}) from ${quotes} where ${quotes.customerId} = ${CID}),
  (select max(${jobs.updatedAt}) from ${jobs} where ${jobs.customerId} = ${CID}),
  (select max(${leads.updatedAt}) from ${leads} where ${leads.customerId} = ${CID}),
  (select max(${calls.occurredAt}) from ${calls} where ${calls.customerId} = ${CID})
)`;

// מצב הלקוח מחושב מההצעות והעבודות שלו, לפי סדר העדיפות הזה:
// פעיל = עבודה מתוכננת או בביצוע, או הצעה שאושרה ועוד לא נפתחה לה עבודה.
// ממתין למענה = הצעה שנשלחה. הצעת מחיר = הצעה בטיוטה.
// ליד חדש = הגיע מליד שהתקבל ב-30 הימים האחרונים, ואין לו עדיין הצעות ועבודות. אחרת: לא פעיל.
export const CUSTOMER_STATUSES = ["פעיל", "הצעת מחיר", "ממתין למענה", "ליד חדש", "לא פעיל"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];
export const ATTENTION = "דורשים טיפול";
export const IN_PROCESS = "בתהליך התקשרות"; // הצעת מחיר או ממתין למענה
export const OPEN_BALANCE = "עם יתרה פתוחה";
export const STATUS_FILTERS = [...CUSTOMER_STATUSES, IN_PROCESS, ATTENTION, OPEN_BALANCE] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export function isStatusFilter(v: unknown): v is StatusFilter {
  return typeof v === "string" && (STATUS_FILTERS as readonly string[]).includes(v);
}

const hasQuote = (status: string) =>
  sql`exists (select 1 from ${quotes} where ${quotes.customerId} = ${CID} and ${quotes.status} = ${status})`;

const statusSql = sql<CustomerStatus>`case
  when exists (select 1 from ${jobs} where ${jobs.customerId} = ${CID} and ${activeJobSql})
    or exists (select 1 from ${quotes} q where q.customer_id = ${CID} and q.status = 'אושרה'
               and not exists (select 1 from ${jobs} j where j.quote_id = q.id)) then 'פעיל'
  when ${hasQuote("נשלחה")} then 'ממתין למענה'
  when ${hasQuote("טיוטה")} then 'הצעת מחיר'
  when not exists (select 1 from ${quotes} where ${quotes.customerId} = ${CID})
    and not exists (select 1 from ${jobs} where ${jobs.customerId} = ${CID})
    and exists (select 1 from ${leads} where ${leads.customerId} = ${CID}
                and ${leads.receivedAt} > now() - interval '30 days') then 'ליד חדש'
  else 'לא פעיל' end`;

// דורש טיפול: מועד הפעולה הבאה הגיע, או הצעה שנשלחה לפני 7 ימים ויותר ועוד אין עליה תשובה.
const attentionSql = (today: string) => sql<boolean>`(
  (${customers.nextActionOn} is not null and ${customers.nextActionOn} <= ${today})
  or exists (select 1 from ${quotes} where ${quotes.customerId} = ${CID} and ${quotes.status} = 'נשלחה'
             and ${quotes.issuedOn} <= (${today}::date - 7))
)`;

// תחום השירות: מהעבודה האחרונה, ואם אין, מהליד האחרון של הלקוח.
const serviceSql = sql<string | null>`coalesce(
  (select s.name from ${jobs} j join ${services} s on s.id = j.service_id where j.customer_id = ${CID} order by j.created_at desc limit 1),
  (select s.name from ${leads} l join ${services} s on s.id = l.service_id where l.customer_id = ${CID} order by l.received_at desc limit 1)
)`;

export const CUSTOMER_SORTS = { name: "שם (א-ב)", activity: "פעילות אחרונה", newest: "חדשים ראשונים" } as const;
export type CustomerSort = keyof typeof CUSTOMER_SORTS;
export const isCustomerSort = (v: unknown): v is CustomerSort => typeof v === "string" && v in CUSTOMER_SORTS;

export const PAGE_SIZE = 20;

export type CustomerFilters = {
  q?: string;
  type?: CustomerType;
  area?: string;
  archived?: boolean;
  status?: StatusFilter;
  sort?: CustomerSort;
};

function customerWhere(f: CustomerFilters, today: string) {
  const term = f.q?.trim();
  const pattern = term ? `%${term}%` : null;
  return and(
    eq(customers.archived, f.archived ?? false),
    f.type ? eq(customers.type, f.type) : undefined,
    f.area ? eq(customers.area, f.area) : undefined,
    f.status === ATTENTION
      ? attentionSql(today)
      : f.status === OPEN_BALANCE
        ? sql`${customers.openingBalance} > 0`
      : f.status === IN_PROCESS
        ? sql`${statusSql} in ('הצעת מחיר', 'ממתין למענה')`
        : f.status
          ? sql`${statusSql} = ${f.status}`
          : undefined,
    pattern
      ? or(
          ilike(customers.name, pattern),
          ilike(customers.area, pattern),
          ilike(customers.taxId, pattern),
          sql`exists (select 1 from ${contacts} where ${contacts.customerId} = ${CID}
             and (${contacts.name} ilike ${pattern} or ${contacts.phone} ilike ${pattern} or ${contacts.email} ilike ${pattern}))`,
        )
      : undefined,
  );
}

const listColumns = (today: string) => ({
  id: customers.id,
  name: customers.name,
  type: customers.type,
  area: customers.area,
  createdAt: customers.createdAt,
  nextAction: customers.nextAction,
  nextActionOn: customers.nextActionOn,
  status: statusSql,
  attention: attentionSql(today),
  service: serviceSql,
  mainContact: sql<string | null>`(select ${contacts.name} from ${contacts} where ${contacts.customerId} = ${CID} order by ${contacts.id} limit 1)`,
  mainPhone: sql<string | null>`(select ${contacts.phone} from ${contacts} where ${contacts.customerId} = ${CID} order by ${contacts.id} limit 1)`,
  mainEmail: sql<string | null>`(select ${contacts.email} from ${contacts} where ${contacts.customerId} = ${CID} order by ${contacts.id} limit 1)`,
  lastActivity,
});

function orderFor(sort: CustomerSort | undefined) {
  if (sort === "activity") return [desc(lastActivity), asc(customers.name)];
  if (sort === "newest") return [desc(customers.createdAt)];
  return [asc(customers.name)];
}

const withDates = <T extends { lastActivity: string }>(r: T) => ({ ...r, lastActivity: new Date(r.lastActivity) });

// עמוד אחד מהרשימה, ומספר הלקוחות הכולל שמתאימים לסינון.
export async function listCustomers(f: CustomerFilters, page: number, today: string) {
  const where = customerWhere(f, today);
  const [rows, [{ n }]] = await Promise.all([
    db
      .select(listColumns(today))
      .from(customers)
      .where(where)
      .orderBy(...orderFor(f.sort))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(customers).where(where),
  ]);
  return { rows: rows.map(withDates), total: n };
}

// כל הלקוחות שמתאימים לסינון, לייצוא.
export async function exportCustomers(f: CustomerFilters, today: string) {
  const rows = await db
    .select({ ...listColumns(today), address: customers.address, taxId: customers.taxId, source: customers.source })
    .from(customers)
    .where(customerWhere(f, today))
    .orderBy(...orderFor(f.sort));
  return rows.map(withDates);
}

export async function customerAreas() {
  const rows = await db
    .selectDistinct({ area: customers.area })
    .from(customers)
    .where(isNotNull(customers.area))
    .orderBy(asc(customers.area));
  return rows.map((r) => r.area as string);
}

// מונים לראש מסך הלקוחות (לקוחות בארכיון לא נספרים). "לידים חדשים" נספרים מטבלת הלידים.
export async function customerKpis(today: string) {
  const [[row], [fresh]] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${statusSql} = 'פעיל')::int`,
        inProcess: sql<number>`count(*) filter (where ${statusSql} in ('הצעת מחיר', 'ממתין למענה'))::int`,
        attention: sql<number>`count(*) filter (where ${attentionSql(today)})::int`,
      })
      .from(customers)
      .where(eq(customers.archived, false)),
    db.select({ n: count() }).from(leads).where(eq(leads.status, "חדש")),
  ]);
  return { ...row, newLeads: fresh.n };
}

export async function customerCount() {
  const [row] = await db.select({ n: count() }).from(customers).where(eq(customers.archived, false));
  return row.n;
}

export async function getCustomer(id: number) {
  const [customer] = await db
    .select({ ...getTableColumns(customers), status: statusSql })
    .from(customers)
    .where(eq(customers.id, id));
  if (!customer) return null;

  const [contactRows, leadRows, jobRows] = await Promise.all([
    db.select().from(contacts).where(eq(contacts.customerId, id)).orderBy(asc(contacts.id)),
    db
      .select({
        id: leads.id,
        receivedAt: leads.receivedAt,
        fullName: leads.fullName,
        status: leads.status,
        service: services.name,
      })
      .from(leads)
      .leftJoin(services, eq(services.id, leads.serviceId))
      .where(eq(leads.customerId, id))
      .orderBy(desc(leads.receivedAt)),
    db
      .select({
        id: jobs.id,
        name: jobs.name,
        status: jobs.status,
        location: jobs.location,
        startsOn: jobs.startsOn,
        endsOn: jobs.endsOn,
        service: services.name,
      })
      .from(jobs)
      .leftJoin(services, eq(services.id, jobs.serviceId))
      .where(eq(jobs.customerId, id))
      .orderBy(desc(jobs.startsOn)),
  ]);

  return { customer, contacts: contactRows, leads: leadRows, jobs: jobRows };
}
