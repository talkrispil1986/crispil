import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CALL_KINDS, CUSTOMER_SOURCES, CUSTOMER_TYPES } from "@/db/schema";
import { CallLog } from "@/components/CallLog";
import { listCalls } from "@/lib/calls";
import { Icon } from "@/components/Icon";
import { StatusBadge } from "@/components/StatusBadge";
import { getCustomer } from "@/lib/customers";
import { formatDate, formatDateTime, formatPhone } from "@/lib/format";
import { quotesForCustomer } from "@/lib/quotes";
import { AccountingForm, ActiveToggle, AddContactForm, ContactRow, EditCustomerForm, NextActionForm } from "../CustomerForms";

type Params = Promise<{ id: string }>;
type Search = Promise<{ tab?: string }>;

const TABS = [
  { key: "documents", label: "מסמכים" },
  { key: "contact", label: "פרטי התקשרות" },
  { key: "calls", label: "שיחות" },
  { key: "accounting", label: "חשבונאות" },
  { key: "jobs", label: "עבודות" },
  { key: "leads", label: "לידים" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function CustomerPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-ink/60">טוען…</p>}>
      <Customer params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const MONTH = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "UTC" });
const monthLabel = (iso: string) => MONTH.format(new Date(`${iso.slice(0, 7)}-01T00:00:00Z`));

async function Customer({ params, searchParams }: { params: Params; searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const rawTab = (await searchParams).tab;
  const tab: TabKey = TABS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : "documents";

  const [data, quotes, callData] = await Promise.all([getCustomer(id), quotesForCustomer(id), listCalls({ customerId: id })]);
  if (!data) notFound();
  const { customer, contacts, leads, jobs } = data;
  const main = contacts[0];
  const newQuoteHref = `/quotes/new?customer=${customer.id}`;
  const tabHref = (key: TabKey) => (key === "documents" ? `/customers/${customer.id}` : `/customers/${customer.id}?tab=${key}`);

  // סכומים כולל מע"מ, באגורות.
  const sum = (status: string) => quotes.filter((q) => q.status === status).reduce((s, q) => s + q.total, 0);
  const balanceAgorot = Math.round(Number(customer.openingBalance ?? 0) * 100);

  // המסמכים מקובצים לפי חודש ההנפקה (הרשימה כבר ממוינת מהחדש לישן).
  const months: { label: string; rows: typeof quotes }[] = [];
  for (const q of quotes) {
    const label = monthLabel(q.issuedOn);
    const last = months.at(-1);
    if (last?.label === label) last.rows.push(q);
    else months.push({ label, rows: [q] });
  }

  const counts: Partial<Record<TabKey, number>> = { documents: quotes.length, jobs: jobs.length, leads: leads.length };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/customers" className="text-sm text-ink/50 hover:text-petrol">
            לקוחות
          </Link>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h1 className="text-3xl font-bold">{customer.name}</h1>
            <span className="text-ink/50">/ כרטיס לקוח</span>
            <span className="self-center">
              <StatusBadge status={customer.status} />
            </span>
          </div>
          {main ? (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-ink/80">
              <span className="font-semibold">{main.name}</span>
              {main.phone && (
                <>
                  <span className="text-ink/30">/</span>
                  <a href={`tel:${main.phone}`} dir="ltr" className="hover:text-petrol hover:underline">
                    {formatPhone(main.phone)}
                  </a>
                </>
              )}
              {main.email && (
                <>
                  <span className="text-ink/30">/</span>
                  <a href={`mailto:${main.email}`} dir="ltr" className="hover:text-petrol hover:underline">
                    {main.email}
                  </a>
                </>
              )}
            </p>
          ) : (
            <p className="mt-2 text-sm text-ink/50">
              אין איש קשר.{" "}
              <Link href={tabHref("contact")} className="text-petrol hover:underline">
                הוספה
              </Link>
            </p>
          )}
        </div>
        <div className="flex items-center gap-4 pt-6">
          <ActiveToggle key={String(customer.archived)} id={customer.id} active={!customer.archived} />
          <details className="relative">
            <summary
              aria-label="פעולות"
              className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-lg text-xl leading-none text-ink/70 hover:bg-black/5 [&::-webkit-details-marker]:hidden"
            >
              ⋮
            </summary>
            <div className="absolute end-0 z-10 mt-1 w-48 overflow-hidden rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-black/10">
              <Link href={newQuoteHref} className="flex items-center gap-2 px-4 py-2 hover:bg-bg">
                <Icon name="plus" className="h-4 w-4" />
                הצעת מחיר חדשה
              </Link>
              {main?.phone && (
                <a href={`tel:${main.phone}`} className="flex items-center gap-2 px-4 py-2 hover:bg-bg">
                  <Icon name="phone" className="h-4 w-4" />
                  חיוג
                </a>
              )}
              {main?.email && (
                <a href={`mailto:${main.email}`} className="flex items-center gap-2 px-4 py-2 hover:bg-bg">
                  <Icon name="mail" className="h-4 w-4" />
                  שליחת מייל
                </a>
              )}
              <Link href={tabHref("contact")} className="flex items-center gap-2 px-4 py-2 hover:bg-bg">
                <Icon name="customer" className="h-4 w-4" />
                עריכת פרטים
              </Link>
            </div>
          </details>
        </div>
      </header>

      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/5">
        <NextActionForm
          key={`${customer.nextAction}-${customer.nextActionOn}`}
          id={customer.id}
          nextAction={customer.nextAction}
          nextActionOn={customer.nextActionOn}
        />
      </div>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <nav className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-black/10 px-4" aria-label="לשוניות כרטיס לקוח">
          {TABS.map((t) => {
            const on = t.key === tab;
            const n = counts[t.key];
            return (
              <Link
                key={t.key}
                href={tabHref(t.key)}
                aria-current={on ? "page" : undefined}
                className={`-mb-px whitespace-nowrap border-b-2 px-5 py-4 text-[15px] transition ${
                  on ? "border-petrol font-semibold text-petrol" : "border-transparent text-ink/70 hover:text-ink"
                }`}
              >
                {t.label}
                {n ? <span className="ms-1.5 text-ink/40">{n}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="p-6 lg:p-8">
          {tab === "documents" && (
            <>
              <div className="grid grid-cols-2 gap-y-6 border-b border-black/10 pb-6 lg:grid-cols-4">
                <Money label="הצעות שאושרו" agorot={sum("אושרה")} />
                <Money label="ממתינות לתשובה" agorot={sum("נשלחה")} />
                <Money label="בטיוטה" agorot={sum("טיוטה")} />
                <Money
                  label="יתרת לקוח"
                  agorot={balanceAgorot}
                  hint="היתרה הפתוחה מהמערכת הקודמת (מורנינג). תתעדכן כשייבנה מודול החיובים."
                />
              </div>

              {months.length === 0 ? (
                <div className="py-12 text-center text-ink/60">
                  עוד אין מסמכים ללקוח הזה.{" "}
                  <Link href={newQuoteHref} className="font-semibold text-petrol hover:underline">
                    + הצעת מחיר
                  </Link>
                </div>
              ) : (
                months.map((m) => (
                  <div key={m.label} className="mt-8">
                    <h2 className="mb-2 text-xl font-bold">{m.label}</h2>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] text-right text-sm">
                        <thead className="text-xs text-ink/50">
                          <tr className="border-b border-black/10">
                            <th className="px-3 py-2 font-normal">סטטוס</th>
                            <th className="px-3 py-2 font-normal">מספר</th>
                            <th className="px-3 py-2 font-normal">תאריך</th>
                            <th className="px-3 py-2 font-normal">סוג המסמך</th>
                            <th className="px-3 py-2 font-normal">תיאור</th>
                            <th className="px-3 py-2 font-normal">סכום</th>
                          </tr>
                        </thead>
                        <tbody>
                          {m.rows.map((q) => (
                            <tr key={q.id} className="border-b border-black/5 hover:bg-bg">
                              <td className="px-3 py-3">
                                <StatusBadge status={q.status} />
                              </td>
                              <td className="px-3 py-3">
                                <Link href={`/quotes/${q.id}`} className="font-semibold underline underline-offset-4 hover:text-petrol">
                                  {q.number}
                                </Link>
                              </td>
                              <td className="px-3 py-3">{formatDate(q.issuedOn)}</td>
                              <td className="px-3 py-3">הצעת מחיר</td>
                              <td className="max-w-64 truncate px-3 py-3 text-ink/80" title={q.description ?? undefined}>
                                {q.description ?? <span className="text-ink/35">—</span>}
                              </td>
                              <td className="whitespace-nowrap px-3 py-3 font-semibold">{formatMoney(q.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === "contact" && (
            <div className="space-y-10">
              <div>
                <h2 className="mb-3 text-lg font-semibold text-petrol">אנשי קשר</h2>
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
              </div>
              <div className="border-t border-black/10 pt-8">
                <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold text-petrol">פרטי הלקוח</h2>
                  <p className="text-sm text-ink/50">
                    לקוח מ-{formatDateTime(customer.createdAt).split(" · ")[0]} · עודכן לאחרונה: {formatDateTime(customer.updatedAt)}
                  </p>
                </div>
                {/* key: אחרי כל שמירה הטופס נטען מחדש עם הערכים מהמסד. */}
                <EditCustomerForm
                  key={customer.updatedAt.toISOString()}
                  customer={customer}
                  types={CUSTOMER_TYPES}
                  sources={CUSTOMER_SOURCES}
                />
              </div>
            </div>
          )}

          {tab === "calls" && (
            <div>
              <h2 className="mb-3 text-lg font-semibold text-petrol">יומן שיחות</h2>
              <CallLog
                owner={{ customerId: customer.id }}
                calls={callData.calls}
                today={callData.today}
                nowTime={callData.nowTime}
                kinds={CALL_KINDS}
                contacts={contacts.map((c) => ({ id: c.id, name: c.name }))}
              />
            </div>
          )}

          {tab === "accounting" && (
            <div className="max-w-2xl space-y-6">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-ink/60">ח.פ. / עוסק מורשה</dt>
                  <dd className="mt-1 font-semibold" dir="ltr">
                    <span className="block text-right">{customer.taxId ?? "—"}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink/60">כתובת לחשבונית</dt>
                  <dd className="mt-1 font-semibold">{customer.address ?? "—"}</dd>
                </div>
              </dl>
              <p className="text-xs text-ink/50">
                ח.פ. וכתובת נערכים ב
                <Link href={tabHref("contact")} className="text-petrol hover:underline">
                  פרטי התקשרות
                </Link>
                .
              </p>
              <div className="border-t border-black/10 pt-6">
                <AccountingForm
                  key={`${customer.accountingRef}-${customer.openingBalance}`}
                  id={customer.id}
                  accountingRef={customer.accountingRef}
                  openingBalance={customer.openingBalance}
                />
              </div>
            </div>
          )}

          {tab === "jobs" &&
            (jobs.length === 0 ? (
              <p className="text-ink/60">עוד אין עבודות. ניהול עבודות ייבנה במסך &quot;עבודות ופרויקטים&quot;.</p>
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
            ))}

          {tab === "leads" &&
            (leads.length === 0 ? (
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
            ))}
        </div>
      </section>
    </div>
  );
}

const NUM = new Intl.NumberFormat("he-IL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMoney = (agorot: number) => `₪${NUM.format(agorot / 100)}`;

// סכום גדול בסגנון הכרטיס: שקלים בגדול, אגורות בקטן.
function Money({ label, agorot, hint }: { label: string; agorot: number; hint?: string }) {
  const [whole, cents] = NUM.format(agorot / 100).split(".");
  return (
    <div className="text-center">
      <p className="font-bold text-ink" dir="ltr">
        <span className="text-lg">₪</span>
        <span className="text-3xl">{whole}</span>
        <span className="text-base">.{cents}</span>
      </p>
      <p className="mt-1 inline-flex items-center gap-1 text-ink/70">
        {label}
        {hint && (
          <span title={hint} className="grid h-4 w-4 cursor-help place-items-center rounded-full ring-1 ring-ink/40 text-[10px] font-bold">
            ?
          </span>
        )}
      </p>
    </div>
  );
}
