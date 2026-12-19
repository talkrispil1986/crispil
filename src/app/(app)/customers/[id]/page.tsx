import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CUSTOMER_TYPES } from "@/db/schema";
import { QuotesTable } from "@/components/QuotesTable";
import { StatusBadge } from "@/components/StatusBadge";
import { card, secondaryButton } from "@/components/ui";
import { getCustomer } from "@/lib/customers";
import { formatDateTime } from "@/lib/format";
import { quotesForCustomer } from "@/lib/quotes";
import { AddContactForm, ContactRow, EditCustomerForm } from "../CustomerForms";

type Params = Promise<{ id: string }>;

export default function CustomerPage({ params }: { params: Params }) {
  return (
    <>
      <Link href="/customers" className="text-sm text-petrol hover:underline">
        → חזרה ללקוחות
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Customer params={params} />
      </Suspense>
    </>
  );
}

async function Customer({ params }: { params: Params }) {
  if (!(await requireUser())) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [data, quotes] = await Promise.all([getCustomer(id), quotesForCustomer(id)]);
  if (!data) notFound();
  const { customer, contacts, leads } = data;

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-bold">{customer.name}</h1>
        {customer.type && <span className="text-ink/60">{customer.type}</span>}
        {customer.area && <span className="text-ink/60">· {customer.area}</span>}
      </div>

      <section className={card}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-petrol">הצעות מחיר</h2>
          <Link href={`/quotes/new?customer=${customer.id}`} className={secondaryButton}>
            + הצעת מחיר
          </Link>
        </div>
        {quotes.length === 0 ? (
          <p className="text-ink/60">עוד אין הצעות מחיר ללקוח הזה.</p>
        ) : (
          <div className="overflow-x-auto">
            <QuotesTable rows={quotes} />
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="mb-2 text-lg font-semibold text-petrol">אנשי קשר</h2>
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

      <section className={card}>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-petrol">פרטי הלקוח</h2>
          <p className="text-sm text-ink/50">עודכן לאחרונה: {formatDateTime(customer.updatedAt)}</p>
        </div>
        {/* key: אחרי כל שמירה הטופס נטען מחדש עם הערכים מהמסד. */}
        <EditCustomerForm key={customer.updatedAt.toISOString()} customer={customer} types={CUSTOMER_TYPES} />
      </section>

      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold text-petrol">לידים שהגיעו מהלקוח</h2>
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
        <p className="mt-4 text-sm text-ink/50">עבודות יופיעו כאן בשלב 6.</p>
      </section>
    </div>
  );
}
