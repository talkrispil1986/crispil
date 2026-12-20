import type { CertState } from "@/lib/team";

const styles: Record<CertState, string> = {
  "פגה": "bg-red-50 text-red-700 ring-1 ring-red-200",
  "לחידוש בקרוב": "bg-orange-100 text-orange-800",
  "בתוקף": "bg-emerald-100 text-emerald-800",
  "ללא תוקף": "bg-black/5 text-ink/60",
};

export function CertBadge({ state, children }: { state: CertState; children?: React.ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${styles[state]}`}>
      {children ?? state}
    </span>
  );
}
