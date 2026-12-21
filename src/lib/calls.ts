import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { calls, contacts } from "@/db/schema";
import { isoDateInIsrael, formatTime } from "@/lib/format";

// השיחות של לקוח או של ליד, מהחדשה לישנה, עם תאריך ושעה בשעון ישראל (לתצוגה ולטופס העריכה).
export async function listCalls(owner: { customerId: number } | { leadId: number }) {
  const rows = await db
    .select({
      id: calls.id,
      occurredAt: calls.occurredAt,
      date: sql<string>`to_char(${calls.occurredAt} at time zone 'Asia/Jerusalem', 'YYYY-MM-DD')`,
      time: sql<string>`to_char(${calls.occurredAt} at time zone 'Asia/Jerusalem', 'HH24:MI')`,
      kind: calls.kind,
      summary: calls.summary,
      contactId: calls.contactId,
      contactName: contacts.name,
      leadId: calls.leadId,
      updatedAt: calls.updatedAt,
    })
    .from(calls)
    .leftJoin(contacts, eq(contacts.id, calls.contactId))
    .where("customerId" in owner ? eq(calls.customerId, owner.customerId) : eq(calls.leadId, owner.leadId))
    .orderBy(desc(calls.occurredAt), desc(calls.id));
  // ברירת המחדל לשיחה חדשה: עכשיו.
  const now = new Date();
  return { calls: rows, today: isoDateInIsrael(now), nowTime: formatTime(now) };
}

export type CallRow = Awaited<ReturnType<typeof listCalls>>["calls"][number];
