import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { card } from "@/components/ui";
import { todayInIsrael } from "@/lib/format";
import { quoteFormOptions } from "@/lib/quotes";
import { NewQuoteForm } from "../QuoteForms";

type SearchParams = Promise<{ customer?: string; lead?: string }>;

export default function NewQuotePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <Link href="/quotes" className="text-sm text-petrol hover:underline">
        → חזרה להצעות מחיר
      </Link>
      <h1 className="mt-4 text-2xl font-bold">הצעת מחיר חדשה</h1>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <NewQuote searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const toId = (v?: string) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

async function NewQuote({ searchParams }: { searchParams: SearchParams }) {
  if (!(await requireUser())) redirect("/login");
  const sp = await searchParams;
  const options = await quoteFormOptions();

  if (options.customers.length === 0) {
    return (
      <p className="mt-6 text-ink/70">
        הצעת מחיר שייכת ללקוח, ועוד אין לקוחות.{" "}
        <Link href="/customers/new" className="font-semibold text-petrol hover:underline">
          יצירת לקוח
        </Link>{" "}
        או המרה של ליד ללקוח מכרטיס הליד.
      </p>
    );
  }

  const customerId = toId(sp.customer);
  return (
    <section className={`${card} mt-6`}>
      <NewQuoteForm
        customers={options.customers}
        leads={options.leads}
        customerId={options.customers.some((c) => c.id === customerId) ? customerId : null}
        leadId={toId(sp.lead)}
        today={todayInIsrael()}
      />
    </section>
  );
}
