import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { formatDate, todayInIsrael } from "@/lib/format";
import { customerCount } from "@/lib/customers";
import { dueFollowUps, leadStatusCounts } from "@/lib/leads";
import { quoteStatusCounts } from "@/lib/quotes";

const upcoming = [{ title: "עבודות ופרויקטים", note: "שלב 6" }];

export default function Home() {
  return (
    <Suspense fallback={<p className="text-ink/60">טוען…</p>}>
      <Dashboard />
    </Suspense>
  );
}

// Everything that depends on the user or on data renders only after the session check.
async function Dashboard() {
  const session = await requireUser();
  if (!session) redirect("/login");

  const [counts, due, customers, quotes] = await Promise.all([
    leadStatusCounts(),
    dueFollowUps(todayInIsrael()),
    customerCount(),
    quoteStatusCounts(),
  ]);
  const sent = quotes.byStatus["נשלחה"] ?? 0;
  const drafts = quotes.byStatus["טיוטה"] ?? 0;
  const fresh = counts.byStatus["חדש"] ?? 0;

  return (
    <>
      <h1 className="text-2xl font-bold">שלום {session.user?.name ?? ""}</h1>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        <li>
          <Link
            href="/leads"
            className="block h-full rounded-2xl bg-white p-6 ring-1 ring-black/5 transition hover:ring-petrol"
          >
            <h2 className="text-lg font-semibold text-petrol">לידים ופניות</h2>
            <p className="mt-1 text-sm text-ink/70">
              {counts.total} לידים · {fresh} חדשים שעוד לא טופלו
            </p>
            {due.length > 0 && (
              <p className="mt-3 text-sm font-semibold text-red-700">
                {due.length === 1 ? "ליד אחד ממתין" : `${due.length} לידים ממתינים`} למעקב (
                {due
                  .slice(0, 3)
                  .map((d) => `${d.fullName} ${formatDate(d.nextFollowUp)}`)
                  .join(", ")}
                {due.length > 3 ? "…" : ""})
              </p>
            )}
          </Link>
        </li>
        <li>
          <Link
            href="/customers"
            className="block h-full rounded-2xl bg-white p-6 ring-1 ring-black/5 transition hover:ring-petrol"
          >
            <h2 className="text-lg font-semibold text-petrol">לקוחות ואנשי קשר</h2>
            <p className="mt-1 text-sm text-ink/70">{customers === 0 ? "עוד אין לקוחות" : `${customers} לקוחות`}</p>
          </Link>
        </li>
        <li>
          <Link
            href="/quotes"
            className="block h-full rounded-2xl bg-white p-6 ring-1 ring-black/5 transition hover:ring-petrol"
          >
            <h2 className="text-lg font-semibold text-petrol">הצעות מחיר</h2>
            <p className="mt-1 text-sm text-ink/70">
              {quotes.total === 0
                ? "עוד אין הצעות מחיר"
                : `${quotes.total} הצעות · ${drafts} בטיוטה · ${sent} ממתינות לתשובה`}
            </p>
          </Link>
        </li>
        {upcoming.map((m) => (
          <li key={m.title} className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
            <h2 className="text-lg font-semibold text-ink/50">{m.title}</h2>
            <p className="mt-1 text-sm text-ink/50">{m.note}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
