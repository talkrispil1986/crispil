// כתובת הקליטה של לידים מטופס האתר: POST /api/leads/intake?key=<סוד>.
// Elementor לא יודע לשלוח כותרות, ולכן הסוד מגיע בכתובת. הסוד נשמר רק במשתני הסביבה של Vercel
// (LEADS_WEBHOOK_SECRET) ובהגדרות הטופס באתר.
// חשוב: Elementor מציג למבקר שגיאה אם התשובה אינה 200. לכן כל מקרה מלבד סוד שגוי מחזיר 200,
// כדי שתקלה אצלנו לא תפיל את הטופס באתר (הליד עדיין מגיע במייל של Elementor).
import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { leads, services } from "@/db/schema";
import { flatten, flattenJson, parseLead } from "@/lib/lead-intake";

const MAX_BODY = 64 * 1024;

function keyOk(given: string | null) {
  const secret = process.env.LEADS_WEBHOOK_SECRET;
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const ok = (body: Record<string, unknown>) => Response.json({ ok: true, ...body });

export async function POST(req: Request) {
  if (!keyOk(new URL(req.url).searchParams.get("key"))) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY) return ok({ saved: false, reason: "too large" });

  let fields;
  const type = req.headers.get("content-type") ?? "";
  try {
    fields = type.includes("application/json") ? flattenJson(JSON.parse(raw)) : flatten(new URLSearchParams(raw));
  } catch {
    return ok({ saved: false, reason: "unreadable body" });
  }

  const lead = parseLead(fields, new Date());
  if (lead.kind === "spam") return ok({ saved: false });
  if (lead.kind === "invalid") {
    console.warn("lead intake: rejected", lead.reason, Object.keys(fields));
    return ok({ saved: false, reason: lead.reason });
  }

  try {
    let serviceId: number | null = null;
    if (lead.serviceName) {
      const [s] = await db.select({ id: services.id }).from(services).where(eq(services.name, lead.serviceName));
      serviceId = s?.id ?? null;
    }
    const rows = await db
      .insert(leads)
      .values({
        receivedAt: new Date(),
        fullName: lead.fullName,
        phone: lead.phone,
        email: lead.email,
        message: lead.message,
        privacyConsent: lead.privacyConsent,
        sourcePageTitle: lead.sourcePageTitle,
        sourcePageUrl: lead.sourcePageUrl,
        serviceId,
        importKey: lead.importKey,
      })
      .onConflictDoNothing({ target: leads.importKey })
      .returning({ id: leads.id });
    revalidatePath("/leads");
    revalidatePath("/");
    return ok({ saved: rows.length > 0, duplicate: rows.length === 0 });
  } catch (err) {
    console.error("lead intake: save failed", err);
    return ok({ saved: false, reason: "server error" });
  }
}
