// המזהה של הליד האחרון שנכנס. המסכים בודקים אותו כל כמה שניות, וכשהוא משתנה הם מתרעננים לבד.
import { max } from "drizzle-orm";
import { requireUser } from "@/auth";
import { db } from "@/db";
import { leads } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireUser())) return Response.json({ error: "unauthorized" }, { status: 401 });
  const [row] = await db.select({ id: max(leads.id) }).from(leads);
  return Response.json({ latest: row?.id ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}
