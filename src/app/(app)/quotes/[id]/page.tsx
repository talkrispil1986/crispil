import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { QUOTE_STATUSES } from "@/db/schema";
import { StatusBadge } from "@/components/StatusBadge";
import { card } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { getQuote } from "@/lib/quotes";
import { DeleteQuoteButton, LinesEditor, QuoteDetailsForm } from "../QuoteForms";

type Params = Promise<{ id: string }>;

export default function QuotePage({ params }: { params: Params }) {
  return (
    <>
      <Link href="/quotes" className="text-sm text-petrol hover:underline">
        → חזרה להצעות מחיר
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Quote params={params} />
      </Suspense>
    </>
  );
}

async function Quote({ params }: { params: Params }) {
  if (!(await requireUser())) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const data = await getQuote(id);
  if (!data) notFound();
  const { quote, customerName, leadName, lines, customerLeads } = data;
  // key: אחרי כל שמירה הטפסים נטענים מחדש עם הערכים מהמסד.
  const version = quote.updatedAt.toISOString();

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">הצעת מחיר {quote.number}</h1>
        <StatusBadge status={quote.status} />
      </div>
      <p className="text-ink/70">
        לקוח:{" "}
        <Link href={`/customers/${quote.customerId}`} className="font-semibold text-petrol hover:underline">
          {customerName}
        </Link>
        {leadName && quote.leadId && (
          <>
            {" · "}ליד:{" "}
            <Link href={`/leads/${quote.leadId}`} className="text-petrol hover:underline">
              {leadName}
            </Link>
          </>
        )}
        {" · "}
        {formatDate(quote.issuedOn)}
        {quote.validUntil && ` · בתוקף עד ${formatDate(quote.validUntil)}`}
      </p>

      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold text-petrol">שורות ההצעה</h2>
        <LinesEditor
          key={version}
          quoteId={quote.id}
          vatRate={quote.vatRate}
          editable={quote.status === "טיוטה"}
          lines={lines}
        />
      </section>

      <section className={card}>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-petrol">פרטים וסטטוס</h2>
          <p className="text-sm text-ink/50">עודכן לאחרונה: {formatDateTime(quote.updatedAt)}</p>
        </div>
        <QuoteDetailsForm key={version} quote={quote} statuses={QUOTE_STATUSES} leads={customerLeads} />
      </section>

      {quote.status === "טיוטה" && (
        <div className="flex justify-end">
          <DeleteQuoteButton id={quote.id} number={quote.number} />
        </div>
      )}
    </div>
  );
}
