import { Icon, type IconName } from "@/components/Icon";

// כרטיס מונה בסגנון הדשבורד: אייקון ברקע בהיר, כותרת ומספר גדול.
export function KpiCard({ label, value, icon, hint }: { label: string; value: number | string; icon: IconName; hint?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink/70">{label}</p>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-petrol/10 text-petrol">
          <Icon name={icon} />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}
