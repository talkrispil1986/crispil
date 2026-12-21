import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { LEAD_STATUSES } from "@/db/schema";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatDateTime, formatPhone, todayInIsrael } from "@/lib/format";
import { isLeadStatus, leadStatusCounts, listLeads } from "@/lib/leads";

export default function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return (
    <>
      <h1 className="text-2xl font-bold">לידים ופניות</h1>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Leads searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Leads({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!(await requireUser())) redirect("/login");
  const { status: raw } = await searchParams;
  const status = isLeadStatus(raw) ? raw : undefined;

  const [rows, counts] = await Promise.all([listLeads(status), leadStatusCounts()]);
  const today = todayInIsrael();

  const tabs = [
    { label: "הכול", href: "/leads", n: counts.total, active: !status },
    ...LEAD_STATUSES.map((s) => ({
      label: s,
      href: `/leads?status=${encodeURIComponent(s)}`,
      n: counts.byStatus[s] ?? 0,
      active: status === s,
    })),
  ];

  return (
    <>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="סינון לפי סטטוס">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm transition ${
              t.active ? "bg-petrol text-white" : "bg-white ring-1 ring-black/10 hover:ring-petrol"
            }`}
          >
            {t.label} <span className={t.active ? "text-white/70" : "text-ink/50"}>{t.n}</span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="mt-10 text-ink/60">אין לידים בסטטוס הזה.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-black/5 text-ink/60">
              <tr>
                <th className="px-5 py-3 font-semibold">התקבל</th>
                <th className="px-5 py-3 font-semibold">שם</th>
                <th className="px-5 py-3 font-semibold">שירות</th>
                <th className="px-5 py-3 font-semibold">טלפון</th>
                <th className="px-5 py-3 font-semibold">סטטוס</th>
                <th className="px-5 py-3 font-semibold">מעקב הבא</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const overdue =
                  r.nextFollowUp && r.nextFollowUp <= today && r.status !== "נסגר" && r.status !== "לא רלוונטי";
                return (
                  <tr key={r.id} className="border-b border-black/5 last:border-0 hover:bg-bg">
                    <td className="whitespace-nowrap px-5 py-3 text-ink/70">{formatDateTime(r.receivedAt)}</td>
                    <td className="px-5 py-3">
                      <Link href={`/leads/${r.id}`} className="font-semibold text-petrol hover:underline">
                        {r.fullName}
                      </Link>
                      {r.duplicateOf && (
                        <span
                          title="יש ליד קודם עם אותו טלפון או מייל"
                          className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"
                        >
                          כפול
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">{r.service ?? <span className="text-ink/40">לא ידוע</span>}</td>
                    <td className="whitespace-nowrap px-5 py-3" dir="ltr">
                      {formatPhone(r.phone)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className={`whitespace-nowrap px-5 py-3 ${overdue ? "font-semibold text-red-700" : ""}`}>
                      {formatDate(r.nextFollowUp)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
