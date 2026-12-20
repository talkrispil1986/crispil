import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { Icon, type IconName } from "@/components/Icon";
import { StatusBadge } from "@/components/StatusBadge";
import {
  activeJobs,
  approvedByMonth,
  dashboardKpis,
  salesFunnel,
  todayItems,
} from "@/lib/dashboard";
import { formatTime, todayInIsrael } from "@/lib/format";
import { onShiftNow, RENEW_WINDOW_DAYS, teamKpis } from "@/lib/team";

type Search = Promise<{ range?: string }>;

export default function Home({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-ink/60">טוען…</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

const NUM = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 0 });
const shekels = (agorot: number) => `₪${NUM.format(Math.round(agorot / 100))}`;
const card = "rounded-2xl bg-white shadow-sm ring-1 ring-black/5";

// כל מה שתלוי במשתמש או בנתונים נטען רק אחרי בדיקת ההתחברות.
async function Dashboard({ searchParams }: { searchParams: Search }) {
  const session = await requireUser();
  if (!session) redirect("/login");
  const range = (await searchParams).range === "12" ? 12 : 6;
  const today = todayInIsrael();

  const [k, today_, jobs, funnel, chart, team, onShift] = await Promise.all([
    dashboardKpis(today),
    todayItems(today),
    activeJobs(),
    salesFunnel(),
    approvedByMonth(today, range),
    teamKpis(today),
    onShiftNow(),
  ]);

  const dateLabel = new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${today}T12:00:00Z`));

  const attention = [
    {
      label: "לידים חדשים",
      n: k.newLeads,
      href: `/leads?status=${encodeURIComponent("חדש")}`,
      tone: "gold",
    },
    {
      label: "מעקבי לידים באיחור",
      n: k.lateLeads,
      href: "/leads",
      tone: "gold",
    },
    {
      label: "לקוחות שדורשים טיפול",
      n: k.customersAttention,
      href: `/customers?status=${encodeURIComponent("דורשים טיפול")}`,
      tone: "gold",
    },
    {
      label: "לקוחות עם יתרה פתוחה",
      n: k.debtors,
      href: `/customers?status=${encodeURIComponent("עם יתרה פתוחה")}`,
      tone: "red",
    },
    {
      label: "תעודות עובדים לחידוש",
      n: team.expired + team.soon,
      href: "/team#certs",
      tone: team.expired > 0 ? "red" : "gold",
    },
  ] as const;
  const alerts = k.lateLeads + k.customersAttention + team.expired;

  return (
    <div className="space-y-5">
      {/* כותרת: שם המסך והתאריך, חיפוש, התראות ויצירה חדשה */}
      <header className="flex flex-wrap items-center gap-4">
        <div className="me-auto">
          <h1 className="text-3xl font-bold">דשבורד</h1>
          <p className="mt-0.5 text-ink/60">{dateLabel}</p>
        </div>
        <form
          action="/search"
          role="search"
          className="order-last w-full lg:order-none lg:w-96"
        >
          <label className="relative block">
            <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-ink/40">
              <Icon name="search" className="h-5 w-5" />
            </span>
            <input
              name="q"
              placeholder="חיפוש לקוח, פרויקט, הצעה או מספר מסמך..."
              aria-label="חיפוש כללי"
              className="h-11 w-full rounded-xl border border-black/10 bg-white ps-10 pe-3 text-sm focus:border-petrol focus:outline-none"
            />
          </label>
        </form>
        <Link
          href="#attention"
          aria-label={`התראות: ${alerts}`}
          className="relative rounded-lg p-2 text-ink/70 hover:bg-black/5"
        >
          <Icon name="bell" className="h-6 w-6" />
          {alerts > 0 && (
            <span className="absolute end-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-bg" />
          )}
        </Link>
        {session.user?.image ? (
          <Image
            src={session.user.image}
            alt={session.user.name ?? "פרופיל"}
            width={40}
            height={40}
            className="h-10 w-10 rounded-full ring-2 ring-white"
          />
        ) : null}
        <details className="relative">
          <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-xl bg-petrol px-5 font-semibold text-white transition hover:bg-ink [&::-webkit-details-marker]:hidden">
            <Icon name="plus" className="h-5 w-5" />
            יצירה חדשה
          </summary>
          <div className="absolute end-0 z-10 mt-1 w-48 overflow-hidden rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-black/10">
            <Link
              href="/customers/new"
              className="flex items-center gap-2 px-4 py-2 hover:bg-bg"
            >
              <Icon name="customer" className="h-4 w-4" />
              לקוח חדש
            </Link>
            <Link
              href="/quotes/new"
              className="flex items-center gap-2 px-4 py-2 hover:bg-bg"
            >
              <Icon name="quote" className="h-4 w-4" />
              הצעת מחיר
            </Link>
          </div>
        </details>
      </header>

      {/* מונים */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Kpi
          label="לידים חדשים"
          value={NUM.format(k.newLeads)}
          icon="leads"
          href={`/leads?status=${encodeURIComponent("חדש")}`}
        />
        <Kpi
          label="הצעות פתוחות"
          value={NUM.format(k.openQuotes)}
          icon="quote"
          href="/quotes"
        />
        <Kpi
          label="עבודות פעילות"
          value={NUM.format(k.activeJobs)}
          icon="job"
          href="/jobs"
        />
        <Kpi
          label="עסקאות שנסגרו"
          value={NUM.format(k.won)}
          icon="handshake"
          href={`/quotes?status=${encodeURIComponent("אושרה")}`}
        />
        <Kpi
          label="שווי עסקאות"
          value={shekels(k.wonTotal)}
          icon="billing"
          href={`/quotes?status=${encodeURIComponent("אושרה")}`}
          hint="הצעות שאושרו, כולל מע״מ"
        />
        <Kpi
          label="יתרה לגבייה"
          value={shekels(k.balanceAgorot)}
          icon="wallet"
          href={`/customers?status=${encodeURIComponent("עם יתרה פתוחה")}`}
          hint="יתרות הלקוחות מהמערכת הקודמת"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* דורש טיפול */}
        <section id="attention" className={`${card} scroll-mt-6 p-5`}>
          <Title icon="alert">דורש טיפול</Title>
          <ul className="space-y-2">
            {attention.map((a) => (
              <li key={a.label}>
                <Link
                  href={a.href}
                  className="flex items-center gap-3 rounded-xl bg-bg px-4 py-3 ring-1 ring-black/5 transition hover:ring-petrol/40"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${a.tone === "red" ? "bg-red-500" : "bg-[#d9a040]"}`}
                  />
                  <span className="flex-1 font-semibold">{a.label}</span>
                  <span
                    className={`grid h-8 min-w-10 place-items-center rounded-lg px-2 font-bold ${
                      a.n === 0
                        ? "bg-black/5 text-ink/40"
                        : a.tone === "red"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {a.n}
                  </span>
                  <Icon name="chevronLeft" className="h-4 w-4 text-ink/40" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* הפעילות היום */}
        <section className={`${card} p-5`}>
          <Title icon="calendar">הפעילות היום</Title>
          {today_.length === 0 ? (
            <p className="rounded-xl bg-bg px-4 py-8 text-center text-ink/60">
              אין פעילות מתוכננת להיום. מעקבי לידים, פעולות מול לקוחות ועבודות
              עם תאריך של היום יופיעו כאן.
            </p>
          ) : (
            <ol className="relative space-y-2 border-s-2 border-petrol/20 ps-5">
              {today_.slice(0, 6).map((t, i) => (
                <li key={i} className="relative">
                  <span className="absolute -start-[27px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-petrol ring-4 ring-white" />
                  <Link
                    href={t.href}
                    className="flex items-center gap-3 rounded-xl bg-bg px-4 py-2.5 ring-1 ring-black/5 hover:ring-petrol/40"
                  >
                    <span className="flex-1">
                      <span className="block font-semibold">{t.title}</span>
                      <span className="block text-sm text-ink/60">
                        {t.note}
                      </span>
                    </span>
                    <span className="rounded-lg bg-petrol/10 px-2.5 py-1 text-sm font-semibold text-petrol">
                      {t.kind}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* עבודות פעילות */}
        <section className={`${card} p-5`}>
          <Title icon="job">עבודות פעילות</Title>
          {jobs.length === 0 ? (
            <p className="rounded-xl bg-bg px-4 py-8 text-center text-ink/60">
              אין עבודות פעילות. עבודות ינוהלו במסך &quot;עבודות
              ופרויקטים&quot;.
            </p>
          ) : (
            <div className="overflow-hidden rounded-xl ring-1 ring-black/5">
              <table className="w-full text-right text-sm">
                <thead className="bg-bg text-ink/60">
                  <tr>
                    <th className="px-4 py-2 font-semibold">פרויקט</th>
                    <th className="px-4 py-2 font-semibold">לקוח</th>
                    <th className="px-4 py-2 font-semibold">סטטוס</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((j) => (
                    <tr key={j.id} className="border-t border-black/5">
                      <td className="px-4 py-2.5">{j.name}</td>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/customers/${j.customerId}`}
                          className="hover:text-petrol hover:underline"
                        >
                          {j.customer}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={j.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* משפך מכירות */}
        <section className={`${card} p-5`}>
          <Title icon="filter">משפך מכירות</Title>
          <div className="space-y-3 rounded-xl bg-bg p-4 ring-1 ring-black/5">
            {funnel.map((f) => {
              const top = funnel[0].n;
              const pct = top ? Math.round((f.n / top) * 100) : 0;
              return (
                <div
                  key={f.label}
                  className="grid grid-cols-[7rem_1fr_6rem] items-center gap-3 text-sm"
                >
                  <span className="font-semibold">{f.label}</span>
                  <span className="h-5 rounded-md bg-black/5">
                    <span
                      className="block h-full rounded-md bg-petrol/80"
                      style={{ width: `${Math.max(pct, f.n ? 3 : 0)}%` }}
                    />
                  </span>
                  <span className="text-ink/70" dir="ltr">
                    <b className="text-ink">{f.n}</b> ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-ink/50">
            אחוזים מתוך כל הלידים. הצעות ועסקאות נספרות מטבלת הצעות המחיר.
          </p>
        </section>

        {/* צוות: מי במשמרת ותעודות לחידוש */}
        <Link href="/team" className={`${card} block p-5 transition hover:ring-petrol/40`}>
          <Title icon="team">צוות</Title>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-bg py-3">
              <p className="text-2xl font-bold">{team.active}</p>
              <p className="text-xs text-ink/60">עובדים</p>
            </div>
            <div className="rounded-xl bg-bg py-3">
              <p className="text-2xl font-bold text-emerald-700">{team.onShift}</p>
              <p className="text-xs text-ink/60">במשמרת</p>
            </div>
            <div className="rounded-xl bg-bg py-3">
              <p className={`text-2xl font-bold ${team.expired ? "text-red-600" : team.soon ? "text-amber-700" : ""}`}>
                {team.expired + team.soon}
              </p>
              <p className="text-xs text-ink/60">תעודות לחידוש</p>
            </div>
          </div>
          {onShift.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {onShift.slice(0, 4).map((o) => (
                <li key={o.employeeId} className="flex justify-between">
                  <span className="font-semibold">{o.fullName}</span>
                  <span className="text-ink/60">מ-{formatTime(o.clockIn)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-sm text-ink/50">
              {team.active === 0 ? "עוד אין עובדים. הוספה במסך צוות." : `אף אחד לא במשמרת. תעודות נספרות לחידוש ${RENEW_WINDOW_DAYS} יום לפני התפוגה.`}
            </p>
          )}
        </Link>
        <Placeholder
          icon="agent"
          title="סוכני AI"
          href="/agents"
          text={'פעילות הסוכנים ומה ממתין לאישור יוצגו במסך "סוכנים".'}
        />
      </div>

      {/* ביצועים עסקיים */}
      <section className={`${card} p-5`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <Title icon="reports" flush>
            ביצועים עסקיים
          </Title>
          <nav
            className="flex rounded-xl bg-bg p-1 text-sm ring-1 ring-black/5"
            aria-label="טווח"
          >
            {[6, 12].map((r) => (
              <Link
                key={r}
                href={r === 6 ? "/" : "/?range=12"}
                scroll={false}
                aria-current={range === r ? "true" : undefined}
                className={`rounded-lg px-3 py-1.5 ${range === r ? "bg-white font-semibold shadow-sm" : "text-ink/60 hover:text-ink"}`}
              >
                {r} החודשים האחרונים
              </Link>
            ))}
          </nav>
        </div>
        <Chart points={chart} />
        <p className="mt-2 text-xs text-ink/50">
          סכום ההצעות שאושרו בכל חודש, כולל מע״מ. כשייבנה מודול החיובים, יוצגו
          כאן ההכנסות בפועל.
        </p>
      </section>
    </div>
  );
}

function Kpi({
  label,
  value,
  icon,
  href,
  hint,
}: {
  label: string;
  value: string;
  icon: IconName;
  href: string;
  hint?: string;
}) {
  return (
    <Link
      href={href}
      title={hint}
      className={`${card} block p-4 transition hover:ring-petrol/40`}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-petrol/10 text-petrol">
          <Icon name={icon} className="h-6 w-6" />
        </span>
        <span className="font-semibold text-ink/80">{label}</span>
      </div>
      <p className="mt-3 text-3xl font-bold" dir="ltr">
        <span className="block text-right">{value}</span>
      </p>
    </Link>
  );
}

function Title({
  icon,
  children,
  flush,
}: {
  icon: IconName;
  children: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <h2
      className={`flex items-center gap-2 text-xl font-bold ${flush ? "" : "mb-4"}`}
    >
      <Icon name={icon} className="h-6 w-6 text-ink/70" />
      {children}
    </h2>
  );
}

function Placeholder({
  icon,
  title,
  href,
  text,
}: {
  icon: IconName;
  title: string;
  href: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className={`${card} block p-5 transition hover:ring-petrol/40`}
    >
      <Title icon={icon}>{title}</Title>
      <p className="rounded-xl bg-bg px-4 py-6 text-center text-ink/50">
        {text}
      </p>
    </Link>
  );
}

const MONTH = new Intl.DateTimeFormat("he-IL", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// גרף שטח פשוט ב-SVG: ציר אנכי בשקלים, נקודה לכל חודש.
function Chart({ points }: { points: { month: string; agorot: number }[] }) {
  const values = points.map((p) => p.agorot / 100);
  const max = niceMax(Math.max(...values));
  const W = 1000;
  const H = 220;
  const x = (i: number) =>
    points.length === 1 ? W / 2 : (i / (points.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;
  const line = values
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const empty = values.every((v) => v === 0);

  return (
    <div className="grid grid-cols-[1fr_auto] gap-x-3">
      <div dir="ltr">
        <div className="relative h-56">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="block h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {ticks.map((t) => (
              <line
                key={t}
                x1={0}
                x2={W}
                y1={y(t)}
                y2={y(t)}
                stroke="currentColor"
                className="text-black/10"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path
              d={`${line} L${W},${H} L0,${H} Z`}
              className="fill-turquoise/20"
            />
            <path
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth={3}
              className="text-petrol"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {/* הנקודות מחוץ ל-SVG, כדי שלא יימתחו */}
          {values.map((v, i) => (
            <span
              key={i}
              title={`₪${NUM.format(v)}`}
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-petrol bg-white"
              style={{
                left: `${(x(i) / W) * 100}%`,
                top: `${(y(v) / H) * 100}%`,
              }}
            />
          ))}
          {empty && (
            <p
              className="absolute inset-0 grid place-items-center text-sm text-ink/50"
              dir="rtl"
            >
              עוד אין הצעות שאושרו בתקופה הזו
            </p>
          )}
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink/60">
          {points.map((p) => (
            <span key={p.month}>
              {MONTH.format(new Date(`${p.month}-01T00:00:00Z`))}
            </span>
          ))}
        </div>
      </div>
      <div
        className="flex h-56 flex-col-reverse justify-between text-xs text-ink/60"
        dir="ltr"
      >
        {ticks.map((t) => (
          <span key={t}>₪{NUM.format(t)}</span>
        ))}
      </div>
    </div>
  );
}

// גבול עליון עגול לציר (1, 2 או 5 כפול חזקת 10).
function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
