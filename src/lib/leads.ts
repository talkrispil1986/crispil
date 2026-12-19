import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, leads, LEAD_STATUSES, services } from "@/db/schema";

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isLeadStatus(v: unknown): v is LeadStatus {
  return typeof v === "string" && (LEAD_STATUSES as readonly string[]).includes(v);
}

export async function listLeads(status?: LeadStatus) {
  return db
    .select({
      id: leads.id,
      receivedAt: leads.receivedAt,
      fullName: leads.fullName,
      phone: leads.phone,
      status: leads.status,
      nextFollowUp: leads.nextFollowUp,
      service: services.name,
    })
    .from(leads)
    .leftJoin(services, eq(services.id, leads.serviceId))
    .where(status ? eq(leads.status, status) : undefined)
    .orderBy(desc(leads.receivedAt));
}

export async function leadStatusCounts() {
  const rows = await db.select({ status: leads.status, n: count() }).from(leads).groupBy(leads.status);
  const map = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<string, number>>;
  return { total: rows.reduce((s, r) => s + r.n, 0), byStatus: map };
}

// לידים פתוחים שתאריך המעקב שלהם הגיע (היום או לפני).
export async function dueFollowUps(today: string) {
  return db
    .select({ id: leads.id, fullName: leads.fullName, nextFollowUp: leads.nextFollowUp })
    .from(leads)
    .where(
      and(
        sql`${leads.nextFollowUp} <= ${today}`,
        sql`${leads.status} not in ('נסגר', 'לא רלוונטי')`,
      ),
    )
    .orderBy(asc(leads.nextFollowUp));
}

export async function getLead(id: number) {
  const [row] = await db
    .select({
      lead: leads,
      service: services.name,
      customerName: customers.name,
    })
    .from(leads)
    .leftJoin(services, eq(services.id, leads.serviceId))
    .leftJoin(customers, eq(customers.id, leads.customerId))
    .where(eq(leads.id, id));
  return row ?? null;
}

export async function listServices() {
  return db
    .select({ id: services.id, name: services.name })
    .from(services)
    .where(eq(services.active, true))
    .orderBy(asc(services.sortOrder));
}
