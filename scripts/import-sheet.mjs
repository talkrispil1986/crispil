// ייבוא חד-פעמי (ובטוח להרצה חוזרת) של השירותים והלידים מהגיליון "קריספיל | לידים".
// שימוש: node --env-file=.env.local scripts/import-sheet.mjs <leads.json>
// leads.json = מערך השורות של הלשונית "לידים מהאתר", כולל שורת הכותרות.
// קובץ הנתונים לא נשמר בריפו, כי יש בו פרטים אישיים.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const SERVICES = [
  "עבודות ימיות",
  "צלילה מקצועית",
  "עבודות תת-ימיות",
  "ריתוך ואיטום תת-ימי",
  "תחזוקת כלי שיט",
  "שיפוץ כלי שיט",
  "בדיקות גוף כלי שיט",
  "סקרים תת-ימיים",
  "גרירה וחילוץ ימי",
  "תשתיות ימיות",
  "מערכות עגינה",
  "תחזוקת מרינות ונמלים",
  "הקמת רציפים ומצופים",
  "בדיקות תקינות רציפים",
  "בדיקות מבניות של רציפי בטון ופלדה",
  "תפעול ותחזוקת מאגרי מים",
  "ניקוי ותיקון מאגרי מים",
  "התקנת משאבות ותחזוקתן",
  "התקנת מצופים וציוד מחקר",
  "עבודות במערכות סולאריות צפות במאגרי מים",
];

// עמוד באתר → השירות שהליד התעניין בו. עמוד שלא ברשימה (למשל "צרו קשר") נשאר בלי שירות.
const PAGE_TO_SERVICE = {
  "/our-services/vessel-towing-and-delivery/": "גרירה וחילוץ ימי",
  "/our-services/underwater-surveys/": "סקרים תת-ימיים",
  "/our-services/refurbishment-and-maintenance-of-ships-and-vessels/": "שיפוץ כלי שיט",
  "/our-services/commercial-diving-works/": "צלילה מקצועית",
};

const EXPECTED_HEADERS = [
  "תאריך", "שם מלא", "טלפון", "מייל", "הודעה", "אישור מדיניות פרטיות",
  "הגיע מעמוד", "לינק לעמוד ממנו הגיע הליד", "סיכום שיחה", "סטטוס",
];

const file = process.argv[2];
if (!file) throw new Error("Usage: node --env-file=.env.local scripts/import-sheet.mjs <leads.json>");
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const [headers, ...rows] = JSON.parse(readFileSync(file, "utf8"));
EXPECTED_HEADERS.forEach((h, i) => {
  if (headers[i] !== h) throw new Error(`Unexpected header in column ${i + 1}: "${headers[i]}"`);
});

const clean = (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

function phone(v) {
  const digits = String(v ?? "").replace(/\D/g, "");
  if (!digits) return null;
  // הגיליון שומר טלפון כמספר, ולכן ה-0 בהתחלה נפל (9 ספרות במקום 10 בנייד).
  return digits.startsWith("0") ? digits : `0${digits}`;
}

// "07/02/2026 | 18:17" → "2026-02-07 18:17" (שעון ישראל; ההמרה ל-UTC נעשית במסד).
function localTimestamp(v) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*\|\s*(\d{1,2}):(\d{2})$/.exec(String(v ?? "").trim());
  if (!m) throw new Error(`Unrecognized date: "${v}"`);
  const [, d, mo, y, h, mi] = m;
  return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")} ${h.padStart(2, "0")}:${mi}`;
}

const sql = neon(url);

for (const [i, name] of SERVICES.entries()) {
  await sql`insert into services (name, sort_order) values (${name}, ${i + 1})
            on conflict (name) do update set sort_order = excluded.sort_order`;
}

const serviceIds = Object.fromEntries(
  (await sql`select id, name from services`).map((r) => [r.name, r.id]),
);

let inserted = 0;
for (const r of rows) {
  if (!clean(r[1])) continue; // שורה ריקה
  const when = localTimestamp(r[0]);
  const tel = phone(r[2]);
  const pageUrl = clean(r[7]);
  const path = pageUrl ? new URL(pageUrl).pathname : null;
  const serviceName = path ? PAGE_TO_SERVICE[path] : undefined;
  const status = clean(r[9]) ?? "חדש";

  const res = await sql`
    insert into leads (received_at, full_name, phone, email, message, privacy_consent,
                       source_page_title, source_page_url, service_id, status, call_summary, import_key)
    values ((${when}::timestamp at time zone 'Asia/Jerusalem'), ${clean(r[1])}, ${tel}, ${clean(r[3])},
            ${clean(r[4])}, ${clean(r[5]) === "on"}, ${clean(r[6])}, ${pageUrl},
            ${serviceName ? serviceIds[serviceName] : null}, ${status}, ${clean(r[8])},
            ${`sheet:${r[0]}|${tel}`})
    on conflict (import_key) do nothing
    returning id`;
  inserted += res.length;
}

const [{ count }] = await sql`select count(*)::int as count from leads`;
console.log(JSON.stringify({ sheetRows: rows.length, inserted, leadsInDb: count, services: SERVICES.length }));
