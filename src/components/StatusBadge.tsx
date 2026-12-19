import type { JOB_STATUSES, LEAD_STATUSES, QUOTE_STATUSES } from "@/db/schema";
import type { CustomerStatus } from "@/lib/customers";

type Status = (typeof LEAD_STATUSES)[number] | (typeof QUOTE_STATUSES)[number] | (typeof JOB_STATUSES)[number];

const styles: Record<Status | CustomerStatus, string> = {
  "חדש": "bg-turquoise/15 text-petrol",
  "נוצר קשר": "bg-sand/20 text-[#7a5a2f]",
  "הצעה נשלחה": "bg-petrol/10 text-petrol",
  "נסגר": "bg-emerald-100 text-emerald-800",
  "לא רלוונטי": "bg-black/5 text-ink/60",
  // הצעות מחיר
  "טיוטה": "bg-black/5 text-ink/70",
  "נשלחה": "bg-sand/20 text-[#7a5a2f]",
  "אושרה": "bg-emerald-100 text-emerald-800",
  "נדחתה": "bg-red-50 text-red-800",
  // עבודות
  "מתוכננת": "bg-sand/20 text-[#7a5a2f]",
  "בביצוע": "bg-turquoise/15 text-petrol",
  "הושלמה": "bg-emerald-100 text-emerald-800",
  // לקוחות
  "פעיל": "bg-emerald-100 text-emerald-800",
  "הצעת מחיר": "bg-orange-100 text-orange-800",
  "ממתין למענה": "bg-black/5 text-ink/70",
  "ליד חדש": "bg-sky-100 text-sky-800",
  "לא פעיל": "bg-black/[0.03] text-ink/45",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = styles[status as Status | CustomerStatus] ?? "bg-black/5 text-ink/70";
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>{status}</span>;
}
