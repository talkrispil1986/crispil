import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, leads, LEAD_STATUSES, services } from "@/db/schema";

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isLeadStatus(v: unknown): v is LeadStatus {
  return typeof v === "string" && (LEAD_STATUSES as readonly string[]).includes(v);
}

// ליד כפול: יש ליד מוקדם יותר עם אותו טלפון או אותו מייל. מחזיר את הליד המקורי (הראשון).
// בשאילתה על טבלה אחת drizzle לא מוסיף שם טבלה לעמודות, ולכן השמות כתובים במפורש.
const duplicateOf = sql<number | null>`(
  select o.id from leads o
  where o.id <> "leads"."id"
    and (o.received_at, o.id) < ("leads"."received_at", "leads"."id")
    and ((nullif("leads"."phone", '') is not null and o.phone = "leads"."phone")
      or (nullif("leads"."email", '') is not null and lower(o.email) = lower("leads"."email")))
  order by o.received_at, o.id
  limit 1)`;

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
      duplicateOf,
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

// כל הפניות האחרות של אותו אדם (אותו טלפון או מייל), מהישנה לחדשה.
export async function relatedLeads(lead: { id: number; phone: string | null; email: string | null }) {
  if (!lead.phone && !lead.email) return [];
  return db
    .select({ id: leads.id, receivedAt: leads.receivedAt, fullName: leads.fullName, status: leads.status })
    .from(leads)
    .where(
      and(
        sql`${leads.id} <> ${lead.id}`,
        sql`(${lead.phone ? sql`${leads.phone} = ${lead.phone}` : sql`false`}
          or ${lead.email ? sql`lower(${leads.email}) = lower(${lead.email})` : sql`false`})`,
      ),
    )
    .orderBy(asc(leads.receivedAt), asc(leads.id));
}

export async function listServices() {
  return db
    .select({ id: services.id, name: services.name })
    .from(services)
    .where(eq(services.active, true))
    .orderBy(asc(services.sortOrder));
}
