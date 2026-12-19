// חישובי סכומים. הכול באגורות (מספרים שלמים) כדי למנוע שגיאות עיגול של מספרים עשרוניים.
// הקובץ משותף לשרת ולדפדפן (בלי גישה למסד).

export type LineAmounts = { quantity: string | number; unitPrice: string | number };

// סכום שורה באגורות: כמות × מחיר ליחידה, מעוגל לאגורה.
export function lineAgorot(l: LineAmounts) {
  const q = Number(l.quantity);
  const p = Number(l.unitPrice);
  if (!Number.isFinite(q) || !Number.isFinite(p)) return 0;
  // כמות ומחיר עם עד 2 ספרות אחרי הנקודה: מכפילים כמספרים שלמים ומעגלים פעם אחת, כמו החישוב במסד.
  return Math.round((Math.round(q * 100) * Math.round(p * 100)) / 100);
}

// סכום ביניים (לפני מע"מ), מע"מ וסה"כ, באגורות.
export function quoteTotals(lines: LineAmounts[], vatRate: string | number) {
  const subtotal = lines.reduce((s, l) => s + lineAgorot(l), 0);
  return totalsFromSubtotal(subtotal, vatRate);
}

export function totalsFromSubtotal(subtotal: number, vatRate: string | number) {
  const vat = Math.round((subtotal * Number(vatRate)) / 100);
  return { subtotal, vat, total: subtotal + vat };
}

const ils = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS", minimumFractionDigits: 2 });

export function formatAgorot(agorot: number) {
  return ils.format(agorot / 100);
}

// "18.00" → "18"
export function formatRate(rate: string | number) {
  return String(Number(rate));
}
