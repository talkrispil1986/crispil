import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CUSTOMER_SOURCES, CUSTOMER_TYPES } from "@/db/schema";
import { Icon } from "@/components/Icon";
import { KpiCard } from "@/components/KpiCard";
import { QuotesTable } from "@/components/QuotesTable";
import { StatusBadge } from "@/components/StatusBadge";
import { card, secondaryButton } from "@/components/ui";
import { getCustomer } from "@/lib/customers";
import { formatDate, formatDateTime, formatPhone } from "@/lib/format";
import { formatAgorot } from "@/lib/money";
import { quotesForCustomer } from "@/lib/quotes";
import { AddContactForm, ContactRow, EditCustomerForm, NextActionForm } from "../CustomerForms";

type Params = Promise<{ id: string }>;
type Search = Promise<{ tab?: string }>;

const TABS = [
  { key: "overview", label: "סקירה" },
  { key: "contacts", label: "אנשי קשר" },
  { key: "quotes", label: "הצעות מחיר" },
  { key: "jobs", label: "עבודות" },
  { key: "leads", label: "לידים" },
  { key: "details", label: "פרטים" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function CustomerPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <>
      <Link href="/customers" className="text-sm text-petrol hover:underline">
        → חזרה ללקוחות
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Customer params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Customer({ params, searchParams }: { params: Params; searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const rawTab = (await searchParams).tab;
  const tab: TabKey = TABS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : "overview";

  const [data, quotes] = await Promise.all([getCustomer(id), quotesForCustomer(id)]);
  if (!data) notFound();
  const { customer, contacts, leads, jobs } = data;
  const main = contacts[0];

  const counts: Partial<Record<TabKey, number>> = {
    contacts: contacts.length,
    quotes: quotes.length,
    jobs: jobs.length,
    leads: leads.length,
  };
  const openQuotes = quotes.filter((q) => q.status === "טיוטה" || q.status === "נשלחה").length;
  const approvedSubtotal = quotes.filter((q) => q.status === "אושרה").reduce((s, q) => s + q.subtotal, 0);
  const activeJobs = jobs.filter((j) => j.status === "מתוכננת" || j.status === "בביצוע").length;
  const newQuoteHref = `/quotes/new?customer=${customer.id}`;

  return (
    <div className="mt-4 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold">{customer.name}</h1>
            <StatusBadge status={customer.status} />
            {customer.type && (
              <span className="rounded-full bg-petrol/10 px-3 py-1 text-xs font-semibold text-petrol">{customer.type}</span>
            )}
            {customer.archived && (
              <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-semibold text-ink/60">בארכיון</span>
            )}
          </div>
          <p className="mt-1 text-ink/60">
            {[customer.area, customer.source, `לקוח מ-${formatDateTime(customer.createdAt).split(" · ")[0]}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {main?.phone && (
            <a href={`tel:${main.phone}`} className={`${secondaryButton} inline-flex items-center gap-2`}>
              <Icon name="phone" className="h-4 w-4" />
              <span dir="ltr">{formatPhone(main.phone)}</span>
            </a>
          )}
          {main?.email && (
            <a href={`mailto:${main.email}`} className={`${secondaryButton} inline-flex items-center gap-2`}>
              <Icon name="mail" className="h-4 w-4" />
              מייל
            </a>
          )}
          <Link
            href={newQuoteHref}
            className="inline-flex items-center gap-2 rounded-full bg-petrol px-5 py-2 text-sm font-semibold text-white transition hover:bg-ink"
          >
            <Icon name="plus" className="h-4 w-4" />
            הצעת מחיר
          </Link>
        </div>
      </header>

      <nav className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-black/10" aria-label="לשוניות כרטיס לקוח">
        {TABS.map((t) => {
          const on = t.key === tab;
          const n = counts[t.key];
          return (
            <Link
              key={t.key}
              href={t.key === "overview" ? `/customers/${customer.id}` : `/customers/${customer.id}?tab=${t.key}`}
              aria-current={on ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm transition ${
                on ? "border-petrol font-semibold text-petrol" : "border-transparent text-ink/60 hover:text-ink"
              }`}
            >
              {t.label}
              {n !== undefined && <span className="ms-1.5 text-ink/40">{n}</span>}
            </Link>
          );
        })}
      </nav>

      {tab === "overview" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="הצעות פתוחות" value={openQuotes} icon="quote" hint="טיוטה או נשלחה" />
            <KpiCard label="הצעות שאושרו" value={formatAgorot(approvedSubtotal)} icon="spark" hint="סה״כ לפני מע״מ" />
            <KpiCard label="עבודות פעילות" value={activeJobs} icon="job" />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <section className={`${card} lg:col-span-2`}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-petrol">הצעות אחרונות</h2>
                {quotes.length > 3 && (
                  <Link href={`/customers/${customer.id}?tab=quotes`} className="text-sm text-petrol hover:underline">
                    לכל ההצעות
                  </Link>
                )}
              </div>
              {quotes.length === 0 ? (
                <p className="text-ink/60">
                  עוד אין הצעות מחיר.{" "}
                  <Link href={newQuoteHref} className="text-petrol hover:underline">
                    פתיחת הצעה
                  </Link>
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <QuotesTable rows={quotes.slice(0, 3)} />
                </div>
              )}
            </section>
            <section className={card}>
              <h2 className="mb-4 text-lg font-semibold text-petrol">פעולה הבאה</h2>
              <NextActionForm
                key={customer.updatedAt.toISOString()}
                id={customer.id}
                nextAction={customer.nextAction}
                nextActionOn={customer.nextActionOn}
              />
              <h2 className="mb-4 mt-6 border-t border-black/5 pt-6 text-lg font-semibold text-petrol">איש קשר ראשי</h2>
              {main ? (
                <div className="space-y-1">
                  <p className="font-semibold">
                    {main.name}
                    {main.role && <span className="font-normal text-ink/60"> · {main.role}</span>}
                  </p>
                  {main.phone && (
                    <a href={`tel:${main.phone}`} dir="ltr" className="block text-right text-petrol hover:underline">
                      {formatPhone(main.phone)}
                    </a>
                  )}
                  {main.email && (
                    <a href={`mailto:${main.email}`} dir="ltr" className="block text-right text-petrol hover:underline">
                      {main.email}
                    </a>
                  )}
                  {contacts.length > 1 && (
                    <Link href={`/customers/${customer.id}?tab=contacts`} className="block pt-2 text-sm text-petrol hover:underline">
                      ועוד {contacts.length - 1} אנשי קשר
                    </Link>
                  )}
                </div>
              ) : (
                <p className="text-ink/60">
                  אין איש קשר.{" "}
                  <Link href={`/customers/${customer.id}?tab=contacts`} className="text-petrol hover:underline">
                    הוספה
                  </Link>
                </p>
              )}
              <h2 className="mb-2 mt-6 text-lg font-semibold text-petrol">הערות</h2>
              <p className="whitespace-pre-line text-sm text-ink/80">
                {customer.notes ?? <span className="text-ink/40">אין הערות.</span>}
              </p>
            </section>
          </div>
        </>
      )}

      {tab === "contacts" && (
        <section className={card}>
          {contacts.length === 0 ? (
            <p className="py-3 text-ink/60">עוד אין אנשי קשר.</p>
          ) : (
            <ul className="divide-y divide-black/5">
              {contacts.map((c) => (
                <ContactRow key={`${c.id}-${c.updatedAt.toISOString()}`} customerId={customer.id} contact={c} />
              ))}
            </ul>
          )}
          <div className="mt-4">
            <AddContactForm customerId={customer.id} />
          </div>
        </section>
      )}

      {tab === "quotes" && (
        <section className={card}>
          {quotes.length === 0 ? (
            <p className="text-ink/60">עוד אין הצעות מחיר ללקוח הזה.</p>
          ) : (
            <div className="overflow-x-auto">
              <QuotesTable rows={quotes} />
            </div>
          )}
        </section>
      )}

      {tab === "jobs" && (
        <section className={card}>
          {jobs.length === 0 ? (
            <p className="text-ink/60">עוד אין עבודות. ניהול עבודות ייבנה בשלב הבא.</p>
          ) : (
            <ul className="divide-y divide-black/5">
              {jobs.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="font-semibold">{j.name}</span>
                  <span className="text-sm text-ink/60">
                    {[j.service, j.location, j.startsOn && formatDate(j.startsOn)].filter(Boolean).join(" · ")}
                  </span>
                  <StatusBadge status={j.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "leads" && (
        <section className={card}>
          {leads.length === 0 ? (
            <p className="text-ink/60">אין לידים מקושרים.</p>
          ) : (
            <ul className="divide-y divide-black/5">
              {leads.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <Link href={`/leads/${l.id}`} className="font-semibold text-petrol hover:underline">
                    {l.fullName}
                  </Link>
                  <span className="text-sm text-ink/60">
                    {formatDateTime(l.receivedAt)}
                    {l.service ? ` · ${l.service}` : ""}
                  </span>
                  <StatusBadge status={l.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "details" && (
        <section className={card}>
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-petrol">פרטי הלקוח</h2>
            <p className="text-sm text-ink/50">עודכן לאחרונה: {formatDateTime(customer.updatedAt)}</p>
          </div>
          {/* key: אחרי כל שמירה הטופס נטען מחדש עם הערכים מהמסד. */}
          <EditCustomerForm
            key={customer.updatedAt.toISOString()}
            customer={customer}
            types={CUSTOMER_TYPES}
            sources={CUSTOMER_SOURCES}
          />
        </section>
      )}
    </div>
  );
}
