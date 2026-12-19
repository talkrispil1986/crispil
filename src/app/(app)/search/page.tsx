import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { Icon } from "@/components/Icon";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime } from "@/lib/format";
import { searchAll } from "@/lib/search";

type Search = Promise<{ q?: string | string[] }>;

export default function SearchPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <h1 className="text-3xl font-bold">חיפוש</h1>
      <Suspense fallback={<p className="mt-6 text-ink/60">מחפשת…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: { searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const raw = (await searchParams).q;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 100);
  const r = q.length >= 2 ? await searchAll(q) : null;
  const total = r ? r.customers.length + r.leads.length + r.quotes.length + r.jobs.length : 0;

  return (
    <>
      <form role="search" className="mt-4 max-w-xl">
        <label className="relative block">
          <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-ink/40">
            <Icon name="search" className="h-5 w-5" />
          </span>
          <input
            key={q}
            name="q"
            defaultValue={q}
            autoFocus
            placeholder="חיפוש לקוח, פרויקט, הצעה או מספר מסמך..."
            aria-label="חיפוש כללי"
            className="h-11 w-full rounded-xl border border-black/10 bg-white ps-10 pe-3 text-sm focus:border-petrol focus:outline-none"
          />
        </label>
      </form>

      {!r ? (
        <p className="mt-6 text-ink/60">כתבי לפחות 2 תווים.</p>
      ) : total === 0 ? (
        <p className="mt-6 text-ink/60">לא נמצאו תוצאות עבור &quot;{q}&quot;.</p>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <Group title="לקוחות" n={r.customers.length}>
            {r.customers.map((c) => (
              <Row key={c.id} href={`/customers/${c.id}`} title={c.name} note={[c.area, c.archived ? "בארכיון" : null].filter(Boolean).join(" · ")} />
            ))}
          </Group>
          <Group title="לידים" n={r.leads.length}>
            {r.leads.map((l) => (
              <Row key={l.id} href={`/leads/${l.id}`} title={l.name} note={formatDateTime(l.receivedAt)} status={l.status} />
            ))}
          </Group>
          <Group title="הצעות מחיר" n={r.quotes.length}>
            {r.quotes.map((x) => (
              <Row key={x.id} href={`/quotes/${x.id}`} title={`הצעה ${x.number}`} note={x.customer} status={x.status} />
            ))}
          </Group>
          <Group title="עבודות" n={r.jobs.length}>
            {r.jobs.map((j) => (
              <Row key={j.id} href={`/customers/${j.customerId}?tab=jobs`} title={j.name} note={j.customer} status={j.status} />
            ))}
          </Group>
        </div>
      )}
    </>
  );
}

function Group({ title, n, children }: { title: string; n: number; children: React.ReactNode }) {
  if (n === 0) return null;
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <h2 className="mb-3 text-lg font-semibold text-petrol">
        {title} <span className="text-ink/40">{n}</span>
      </h2>
      <ul className="divide-y divide-black/5">{children}</ul>
    </section>
  );
}

function Row({ href, title, note, status }: { href: string; title: string; note?: string; status?: string }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 py-2.5 hover:text-petrol">
        <span className="flex-1">
          <span className="block font-semibold">{title}</span>
          {note && <span className="block text-sm text-ink/55">{note}</span>}
        </span>
        {status && <StatusBadge status={status} />}
      </Link>
    </li>
  );
}
