import type { LEAD_STATUSES } from "@/db/schema";

type LeadStatus = (typeof LEAD_STATUSES)[number];

const styles: Record<LeadStatus, string> = {
  "חדש": "bg-turquoise/15 text-petrol",
  "נוצר קשר": "bg-sand/20 text-[#7a5a2f]",
  "הצעה נשלחה": "bg-petrol/10 text-petrol",
  "נסגר": "bg-emerald-100 text-emerald-800",
  "לא רלוונטי": "bg-black/5 text-ink/60",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = styles[status as LeadStatus] ?? "bg-black/5 text-ink/70";
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>{status}</span>;
}
