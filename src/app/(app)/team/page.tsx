import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CertBadge } from "@/components/CertBadge";
import { Icon } from "@/components/Icon";
import { StatTile } from "@/components/KpiCard";
import { formatDate, formatHours, formatPhone, formatTime, todayInIsrael } from "@/lib/format";
import { certAlerts, certState, expiryText, listEmployees, RENEW_WINDOW_DAYS, teamKpis } from "@/lib/team";
import { ClockButton } from "./TeamForms";

type Search = Promise<{ inactive?: string }>;

export default function TeamPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">צוות</h1>
          <p className="mt-1 text-ink/60">פרטי העובדים, תעודות ותוקף, ושעון נוכחות</p>
        </div>
        <Link
          href="/team/new"
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 font-semibold text-white transition hover:bg-petrol"
        >
          <Icon name="userPlus" className="h-5 w-5" />
          עובד חדש
        </Link>
      </header>
      <Suspense fallback={<p className="text-ink/60">טוען…</p>}>
        <Team searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Team({ searchParams }: { searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const inactive = (await searchParams).inactive === "1";
  const today = todayInIsrael();
  const [kpis, alerts, rows] = await Promise.all([teamKpis(today), certAlerts(today), listEmployees({ inactive, today })]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="עובדים פעילים" value={kpis.active} icon="team" tone="slate" href="/team" />
        <StatTile label="במשמרת עכשיו" value={kpis.onShift} icon="clock" tone="green" href="/team" />
        <StatTile label={`לחידוש ב-${RENEW_WINDOW_DAYS} יום`} value={kpis.soon} icon="award" tone="gold" href="#certs" />
        <StatTile label="תעודות שפגו" value={kpis.expired} icon="alert" tone="red" href="#certs" />
      </div>

      {alerts.length > 0 && (
        <section id="certs" className="scroll-mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
            <Icon name="award" className="h-6 w-6 text-ink/70" />
            תעודות לחידוש
          </h2>
          <ul className="divide-y divide-black/5">
            {alerts.map((a) => {
              const state = certState(a.expiresOn, today);
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <Link href={`/team/${a.employeeId}?tab=certs`} className="font-semibold hover:text-petrol hover:underline">
                      {a.employeeName}
                    </Link>
                    <span className="text-ink/60"> · {a.type === "אחר" ? a.name : a.type}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-ink/60">{formatDate(a.expiresOn)}</span>
                    <CertBadge state={state}>{expiryText(a.expiresOn!, today)}</CertBadge>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 px-5 py-3">
          <h2 className="text-lg font-bold">{inactive ? "עובדים לא פעילים" : "עובדים"}</h2>
          <Link href={inactive ? "/team" : "/team?inactive=1"} className="text-sm text-petrol hover:underline">
            {inactive ? "חזרה לעובדים פעילים" : "הצגת עובדים לא פעילים"}
          </Link>
        </div>
        {rows.length === 0 ? (
          <div className="px-5 py-14 text-center text-ink/60">
            {inactive ? (
              "אין עובדים לא פעילים."
            ) : (
              <>
                עוד אין עובדים במערכת.{" "}
                <Link href="/team/new" className="font-semibold text-petrol hover:underline">
                  + עובד חדש
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-sm">
              <thead className="text-xs text-ink/50">
                <tr className="border-b border-black/10">
                  <th className="px-5 py-3 font-normal">עובד</th>
                  <th className="px-3 py-3 font-normal">טלפון</th>
                  <th className="px-3 py-3 font-normal">תעודות</th>
                  <th className="px-3 py-3 font-normal">שעות החודש</th>
                  <th className="px-5 py-3 font-normal">נוכחות</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const since = r.onShiftSince ? new Date(r.onShiftSince) : null;
                  return (
                    <tr key={r.id} className="relative border-b border-black/5 hover:bg-bg">
                      <td className="px-5 py-3">
                        <Link href={`/team/${r.id}`} className="font-semibold after:absolute after:inset-0 hover:text-petrol">
                          {r.fullName}
                        </Link>
                        <p className="text-xs text-ink/55">{[r.role, r.employmentType].filter(Boolean).join(" · ") || "—"}</p>
                      </td>
                      <td className="px-3 py-3" dir="ltr">
                        <span className="block text-right">{formatPhone(r.phone) || "—"}</span>
                      </td>
                      <td className="px-3 py-3">
                        {r.expired > 0 ? (
                          <CertBadge state="פגה">{r.expired === 1 ? "תעודה פגה" : `${r.expired} תעודות פגו`}</CertBadge>
                        ) : r.soon > 0 ? (
                          <CertBadge state="לחידוש בקרוב">{r.soon === 1 ? "תעודה לחידוש" : `${r.soon} לחידוש`}</CertBadge>
                        ) : r.certs > 0 ? (
                          <span className="text-ink/60">
                            {r.certs} בתוקף{r.nextExpiry ? ` · עד ${formatDate(r.nextExpiry)}` : ""}
                          </span>
                        ) : (
                          <span className="text-ink/40">אין תעודות</span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-semibold">{formatHours(r.monthHours)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-3">
                          {since && <span className="text-xs text-emerald-700">במשמרת מ-{formatTime(since)}</span>}
                          {r.active && <ClockButton employeeId={r.id} onShift={!!since} compact />}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
