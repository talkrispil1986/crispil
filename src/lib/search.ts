import { asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contacts, customers, jobs, leads, quotes } from "@/db/schema";

// חיפוש כללי מראש מסך הבית: לקוחות, לידים, הצעות מחיר ועבודות. עד 10 תוצאות מכל סוג.
export async function searchAll(term: string) {
  const p = `%${term}%`;
  const digits = term.replace(/\D/g, "");
  const phone = digits.length >= 3 ? `%${digits}%` : null;

  const [customerRows, leadRows, quoteRows, jobRows] = await Promise.all([
    db
      .select({ id: customers.id, name: customers.name, area: customers.area, archived: customers.archived })
      .from(customers)
      .where(
        or(
          ilike(customers.name, p),
          ilike(customers.taxId, p),
          sql`exists (select 1 from ${contacts} where ${contacts.customerId} = ${sql.raw('"customers"."id"')}
             and (${contacts.name} ilike ${p} or ${contacts.email} ilike ${p}
                  ${phone ? sql`or regexp_replace(coalesce(${contacts.phone}, ''), '\\D', '', 'g') like ${phone}` : sql``}))`,
        ),
      )
      .orderBy(asc(customers.name))
      .limit(10),
    db
      .select({ id: leads.id, name: leads.fullName, status: leads.status, receivedAt: leads.receivedAt })
      .from(leads)
      .where(
        or(
          ilike(leads.fullName, p),
          ilike(leads.email, p),
          phone ? sql`regexp_replace(coalesce(${leads.phone}, ''), '\\D', '', 'g') like ${phone}` : undefined,
        ),
      )
      .orderBy(desc(leads.receivedAt))
      .limit(10),
    db
      .select({ id: quotes.id, number: quotes.number, status: quotes.status, customer: customers.name })
      .from(quotes)
      .innerJoin(customers, eq(customers.id, quotes.customerId))
      .where(or(ilike(quotes.number, p), ilike(customers.name, p)))
      .orderBy(desc(quotes.issuedOn))
      .limit(10),
    db
      .select({ id: jobs.id, name: jobs.name, status: jobs.status, customerId: customers.id, customer: customers.name })
      .from(jobs)
      .innerJoin(customers, eq(customers.id, jobs.customerId))
      .where(or(ilike(jobs.name, p), ilike(jobs.location, p)))
      .orderBy(desc(jobs.createdAt))
      .limit(10),
  ]);
  return { customers: customerRows, leads: leadRows, quotes: quoteRows, jobs: jobRows };
}
