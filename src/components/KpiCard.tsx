import Link from "next/link";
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

const tones = {
  slate: "text-ink/60",
  green: "text-emerald-600",
  blue: "text-sky-600",
  gold: "text-[#a77c45]",
  red: "text-red-600",
} as const;

// אריח מונה מצומצם: אייקון צבעוני, מספר גדול ותווית. לחיצה מסננת את הרשימה.
export function StatTile(props: {
  label: string;
  value: number;
  icon: IconName;
  tone: keyof typeof tones;
  href: string;
  on?: boolean;
}) {
  return (
    <Link
      href={props.href}
      aria-current={props.on ? "true" : undefined}
      className={`block rounded-2xl bg-white p-4 shadow-sm ring-1 transition hover:ring-petrol/40 ${
        props.on ? "ring-2 ring-petrol" : "ring-black/10"
      }`}
    >
      <Icon name={props.icon} className={`h-5 w-5 ${tones[props.tone]}`} />
      <p className="mt-2 text-3xl font-bold leading-none text-ink">{props.value}</p>
      <p className="mt-2 text-sm text-ink/60">{props.label}</p>
    </Link>
  );
}
