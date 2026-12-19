import { asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contacts, customers, leads, services } from "@/db/schema";

export async function listCustomers(q?: string) {
  const term = q?.trim();
  const pattern = term ? `%${term}%` : null;

  return db
    .select({
      id: customers.id,
      name: customers.name,
      type: customers.type,
      area: customers.area,
      createdAt: customers.createdAt,
      contactCount: sql<number>`(select count(*)::int from ${contacts} where ${contacts.customerId} = ${customers.id})`,
      mainContact: sql<string | null>`(select ${contacts.name} from ${contacts} where ${contacts.customerId} = ${customers.id} order by ${contacts.id} limit 1)`,
      mainPhone: sql<string | null>`(select ${contacts.phone} from ${contacts} where ${contacts.customerId} = ${customers.id} order by ${contacts.id} limit 1)`,
    })
    .from(customers)
    .where(
      pattern
        ? or(
            ilike(customers.name, pattern),
            ilike(customers.area, pattern),
            sql`exists (select 1 from ${contacts} where ${contacts.customerId} = ${customers.id}
                 and (${contacts.name} ilike ${pattern} or ${contacts.phone} ilike ${pattern} or ${contacts.email} ilike ${pattern}))`,
          )
        : undefined,
    )
    .orderBy(asc(customers.name));
}

export async function customerCount() {
  const [row] = await db.select({ n: count() }).from(customers);
  return row.n;
}

export async function getCustomer(id: number) {
  const [customer] = await db.select().from(customers).where(eq(customers.id, id));
  if (!customer) return null;

  const [contactRows, leadRows] = await Promise.all([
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
  ]);

  return { customer, contacts: contactRows, leads: leadRows };
}
