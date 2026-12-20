import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { EMPLOYMENT_TYPES } from "@/db/schema";
import { card } from "@/components/ui";
import { NewEmployeeForm } from "../TeamForms";

export default function NewEmployeePage() {
  return (
    <>
      <Link href="/team" className="text-sm text-petrol hover:underline">
        → חזרה לצוות
      </Link>
      <h1 className="mt-4 text-2xl font-bold">עובד חדש</h1>
      <p className="mt-1 text-sm text-ink/60">תעודות, מסמכים ושעות מוסיפים אחרי השמירה, בכרטיס העובד.</p>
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
      <NewEmployeeForm types={EMPLOYMENT_TYPES} />
    </section>
  );
}
