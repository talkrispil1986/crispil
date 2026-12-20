const dateTimeParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jerusalem",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// "21/11/2026 · 10:26" (שעון ישראל).
export function formatDateTime(d: Date) {
  const p = Object.fromEntries(dateTimeParts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} · ${p.hour}:${p.minute}`;
}

// תאריך בלי שעה מהמסד מגיע כמחרוזת "YYYY-MM-DD".
export function formatDate(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function todayInIsrael() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
}

export function formatPhone(p: string | null) {
  if (!p) return "";
  return /^05\d{8}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p;
}

const timeParts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// "08:05" בשעון ישראל.
export function formatTime(d: Date) {
  return timeParts.format(d);
}

// התאריך בשעון ישראל, "YYYY-MM-DD".
export function isoDateInIsrael(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(d);
}

// משך בשעות עשרוניות → "7:30".
export function formatHours(hours: number) {
  const m = Math.round(hours * 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}
