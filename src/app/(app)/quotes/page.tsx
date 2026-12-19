import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { QUOTE_STATUSES } from "@/db/schema";
import { QuotesTable } from "@/components/QuotesTable";
import { primaryButton } from "@/components/ui";
import { isQuoteStatus, listQuotes, quoteStatusCounts } from "@/lib/quotes";

type SearchParams = Promise<{ status?: string }>;

export default function QuotesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">הצעות מחיר</h1>
        <Link href="/quotes/new" className={primaryButton}>
          + הצעה חדשה
        </Link>
      </div>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Quotes searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Quotes({ searchParams }: { searchParams: SearchParams }) {
  if (!(await requireUser())) redirect("/login");
  const { status: raw } = await searchParams;
  const status = isQuoteStatus(raw) ? raw : undefined;

  const [rows, counts] = await Promise.all([listQuotes(status), quoteStatusCounts()]);

  const tabs = [
    { label: "הכול", href: "/quotes", n: counts.total, active: !status },
    ...QUOTE_STATUSES.map((s) => ({
      label: s,
      href: `/quotes?status=${encodeURIComponent(s)}`,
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
        <p className="mt-10 text-ink/60">
          {counts.total === 0 ? "עוד אין הצעות מחיר. פותחים הצעה מכרטיס לקוח או מהכפתור למעלה." : "אין הצעות בסטטוס הזה."}
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
          <QuotesTable rows={rows} showCustomer />
        </div>
      )}
    </>
  );
}
