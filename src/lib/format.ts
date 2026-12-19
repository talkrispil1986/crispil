const dateTime = new Intl.DateTimeFormat("he-IL", {
  timeZone: "Asia/Jerusalem",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(d: Date) {
  return dateTime.format(d);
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
