import { and, asc, count, desc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contacts, customers, CUSTOMER_TYPES, jobs, leads, quotes, services } from "@/db/schema";

export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export function isCustomerType(v: unknown): v is CustomerType {
  return typeof v === "string" && (CUSTOMER_TYPES as readonly string[]).includes(v);
}

// מזהה הלקוח מהשאילתה החיצונית. Drizzle כותב עמודות בלי שם טבלה בשאילתה על טבלה אחת,
// ובתוך תת-שאילתה "id" היה מתפרש כעמודה של הטבלה הפנימית. לכן כותבים אותו במפורש.
const CID = sql.raw('"customers"."id"');

// "פתוחה" = טיוטה או נשלחה. "פעילה" = מתוכננת או בביצוע.
const openQuoteSql = sql`${quotes.status} in ('טיוטה', 'נשלחה')`;
const activeJobSql = sql`${jobs.status} in ('מתוכננת', 'בביצוע')`;

const openQuotesCount = sql<number>`(select count(*)::int from ${quotes} where ${quotes.customerId} = ${CID} and ${openQuoteSql})`;
const activeJobsCount = sql<number>`(select count(*)::int from ${jobs} where ${jobs.customerId} = ${CID} and ${activeJobSql})`;

// הפעילות האחרונה: העדכון המאוחר ביותר בלקוח, באנשי הקשר, בהצעות, בעבודות או בלידים שלו.
const lastActivity = sql<string>`greatest(
  ${customers.updatedAt},
  (select max(${contacts.updatedAt}) from ${contacts} where ${contacts.customerId} = ${CID}),
  (select max(${quotes.updatedAt}) from ${quotes} where ${quotes.customerId} = ${CID}),
  (select max(${jobs.updatedAt}) from ${jobs} where ${jobs.customerId} = ${CID}),
  (select max(${leads.updatedAt}) from ${leads} where ${leads.customerId} = ${CID})
)`;

export type CustomerFilters = { q?: string; type?: CustomerType; area?: string; archived?: boolean };

export async function listCustomers(f: CustomerFilters = {}) {
  const term = f.q?.trim();
  const pattern = term ? `%${term}%` : null;

  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      type: customers.type,
      area: customers.area,
      contactCount: sql<number>`(select count(*)::int from ${contacts} where ${contacts.customerId} = ${CID})`,
      mainContact: sql<string | null>`(select ${contacts.name} from ${contacts} where ${contacts.customerId} = ${CID} order by ${contacts.id} limit 1)`,
      mainPhone: sql<string | null>`(select ${contacts.phone} from ${contacts} where ${contacts.customerId} = ${CID} order by ${contacts.id} limit 1)`,
      openQuotes: openQuotesCount,
      activeJobs: activeJobsCount,
      lastActivity,
    })
    .from(customers)
    .where(
      and(
        eq(customers.archived, f.archived ?? false),
        f.type ? eq(customers.type, f.type) : undefined,
        f.area ? eq(customers.area, f.area) : undefined,
        pattern
          ? or(
              ilike(customers.name, pattern),
              ilike(customers.area, pattern),
              ilike(customers.taxId, pattern),
              sql`exists (select 1 from ${contacts} where ${contacts.customerId} = ${CID}
                 and (${contacts.name} ilike ${pattern} or ${contacts.phone} ilike ${pattern} or ${contacts.email} ilike ${pattern}))`,
            )
          : undefined,
      ),
    )
    .orderBy(asc(customers.name));

  // greatest() מחזיר מחרוזת מהמסד בדרייבר הזה; ממירים לתאריך.
  return rows.map((r) => ({ ...r, lastActivity: new Date(r.lastActivity) }));
}

export async function customerAreas() {
  const rows = await db
    .selectDistinct({ area: customers.area })
    .from(customers)
    .where(isNotNull(customers.area))
    .orderBy(asc(customers.area));
  return rows.map((r) => r.area as string);
}

// מונים לראש מסך הלקוחות (לקוחות בארכיון לא נספרים).
export async function customerKpis() {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      inCare: sql<number>`count(*) filter (where ${openQuotesCount} > 0 or ${activeJobsCount} > 0)::int`,
      newThisMonth: sql<number>`count(*) filter (where ${customers.createdAt} >= date_trunc('month', now() at time zone 'Asia/Jerusalem') at time zone 'Asia/Jerusalem')::int`,
      archived: sql<number>`(select count(*)::int from ${customers} c2 where c2.archived)`,
    })
    .from(customers)
    .where(eq(customers.archived, false));
  const [awaiting] = await db.select({ n: count() }).from(quotes).where(eq(quotes.status, "נשלחה"));
  return { ...row, awaiting: awaiting.n };
}

export async function customerCount() {
  const [row] = await db.select({ n: count() }).from(customers).where(eq(customers.archived, false));
  return row.n;
}

export async function getCustomer(id: number) {
  const [customer] = await db.select().from(customers).where(eq(customers.id, id));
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
