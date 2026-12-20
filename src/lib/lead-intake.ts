// קליטת ליד מטופס האתר (Elementor, פעולת Webhook) והפיכתו לשורה בטבלת הלידים.
// הטופס באתר הוא תבנית אחת שמופיעה בכל העמודים. מזהי השדות שלו:
//   name = שם מלא · message = טלפון (כן, השדה נקרא message) · email = מייל
//   contacttxtfield = ההודעה · field_540aa9b = אישור מדיניות פרטיות
//   field_51e3bd1 = שדה מוסתר נגד בוטים (מלא = בוט) · field_94873ed / field_652ea61 = כותרת וקישור העמוד
import { createHash } from "node:crypto";

// עמוד באתר → השירות שהליד התעניין בו. עמוד שלא ברשימה (למשל "צרו קשר") נשאר בלי שירות.
// אותה רשימה כמו בייבוא מהגיליון (scripts/import-sheet.mjs).
export const PAGE_TO_SERVICE: Record<string, string> = {
  "/our-services/vessel-towing-and-delivery/": "גרירה וחילוץ ימי",
  "/our-services/underwater-surveys/": "סקרים תת-ימיים",
  "/our-services/refurbishment-and-maintenance-of-ships-and-vessels/": "שיפוץ כלי שיט",
  "/our-services/commercial-diving-works/": "צלילה מקצועית",
};

type Flat = Record<string, string>;

// Elementor שולח את השדות או בשמות פשוטים ("שם מלא", "name"), או, כשמסומן "Advanced Data",
// במבנה fields[name][value] ו-meta[page_url][value]. מיישרים הכול למפתח אחד לכל ערך.
export function flatten(entries: Iterable<[string, unknown]>): Flat {
  const out: Flat = {};
  for (const [rawKey, rawValue] of entries) {
    const value = typeof rawValue === "string" ? rawValue : rawValue == null ? "" : String(rawValue);
    const m = /^(fields|meta|form)\[([^\]]+)\](?:\[([^\]]+)\])?$/.exec(rawKey);
    if (m) {
      const [, group, id, prop] = m;
      if (group === "form") out[`form_${id}`] = value;
      else if (!prop || prop === "value") out[id] = value;
      else if (prop === "title" && value) out[`${id}__title`] = value;
      continue;
    }
    out[rawKey] = value;
  }
  return out;
}

// JSON מ-Elementor מגיע מקונן ({ fields: { name: { value } } }). פורסים אותו לאותו מבנה.
export function flattenJson(body: unknown): Flat {
  const pairs: [string, unknown][] = [];
  const walk = (prefix: string, v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [k, child] of Object.entries(v)) walk(prefix ? `${prefix}[${k}]` : k, child);
    } else pairs.push([prefix, v]);
  };
  walk("", body);
  return flatten(pairs);
}

const pick = (f: Flat, ...keys: string[]) => {
  for (const k of keys) {
    const v = f[k]?.trim();
    if (v) return v;
  }
  return null;
};

const cap = (v: string | null, max: number) => (v && v.length > max ? v.slice(0, max) : v);

function normalizePhone(v: string | null) {
  if (!v) return null;
  const digits = v.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("972")) return `0${digits.slice(3)}`;
  return digits.startsWith("0") ? digits : `0${digits}`;
}

export type IntakeResult =
  | { kind: "spam" }
  | { kind: "invalid"; reason: string }
  | {
      kind: "lead";
      fullName: string;
      phone: string | null;
      email: string | null;
      message: string | null;
      privacyConsent: boolean;
      sourcePageTitle: string | null;
      sourcePageUrl: string | null;
      serviceName: string | null;
      importKey: string;
    };

export function parseLead(f: Flat, now: Date): IntakeResult {
  if (pick(f, "field_51e3bd1")) return { kind: "spam" };

  const fullName = cap(pick(f, "name", "שם מלא", "שם"), 120);
  const phone = normalizePhone(cap(pick(f, "message", "phone", "טלפון"), 40));
  const email = cap(pick(f, "email", "מייל", "אימייל"), 200);
  const message = cap(pick(f, "contacttxtfield", "הודעה", "על מה תרצו שנצלול יחד?"), 5000);
  const consent = pick(f, "field_540aa9b", "אישור מדיניות פרטיות", "acceptance");
  const sourcePageUrl = cap(pick(f, "page_url", "field_652ea61", "לינק לעמוד ממנו הגיע הליד"), 500);
  const sourcePageTitle = cap(pick(f, "page_title", "field_94873ed", "הגיע מעמוד"), 300);

  if (!fullName) return { kind: "invalid", reason: "missing name" };
  if (!phone && !email) return { kind: "invalid", reason: "missing phone and email" };

  let path: string | null = null;
  try {
    path = sourcePageUrl ? decodeURI(new URL(sourcePageUrl).pathname) : null;
  } catch {
    path = null;
  }

  // אותה פנייה שנשלחה פעמיים באותה דקה (לחיצה כפולה, ניסיון חוזר) נשמרת פעם אחת.
  const minute = Math.floor(now.getTime() / 60_000);
  const hash = createHash("sha256")
    .update([fullName, phone, email, message].join("|"))
    .digest("hex")
    .slice(0, 24);

  return {
    kind: "lead",
    fullName,
    phone,
    email,
    message,
    privacyConsent: !!consent && consent !== "0" && consent.toLowerCase() !== "off",
    sourcePageTitle,
    sourcePageUrl,
    serviceName: path ? (PAGE_TO_SERVICE[path] ?? null) : null,
    importKey: `web:${minute}:${hash}`,
  };
}
