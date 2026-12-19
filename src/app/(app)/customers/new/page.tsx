import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CUSTOMER_SOURCES, CUSTOMER_TYPES } from "@/db/schema";
import { card } from "@/components/ui";
import { NewCustomerForm } from "../CustomerForms";

export default function NewCustomerPage() {
  return (
    <>
      <Link href="/customers" className="text-sm text-petrol hover:underline">
        → חזרה ללקוחות
      </Link>
      <h1 className="mt-4 text-2xl font-bold">לקוח חדש</h1>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Guarded />
      </Suspense>
    </>
  );
}

async function Guarded() {
  if (!(await requireUser())) redirect("/login");
  return (
    <section className={`${card} mt-6`}>
      <NewCustomerForm types={CUSTOMER_TYPES} sources={CUSTOMER_SOURCES} />
    </section>
  );
}
