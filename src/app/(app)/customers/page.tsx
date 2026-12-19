import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { field, primaryButton } from "@/components/ui";
import { listCustomers } from "@/lib/customers";
import { formatPhone } from "@/lib/format";

type Search = Promise<{ q?: string }>;

export default function CustomersPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">לקוחות ואנשי קשר</h1>
        <Link href="/customers/new" className={primaryButton}>
          + לקוח חדש
        </Link>
      </div>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Customers({ searchParams }: { searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const { q } = await searchParams;
  const rows = await listCustomers(q);

  return (
    <>
      <form className="mt-6 flex max-w-md gap-2" role="search">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="חיפוש לפי שם, אזור, איש קשר, טלפון או מייל"
          aria-label="חיפוש לקוחות"
          className={`${field} mt-0`}
        />
        <button type="submit" className="rounded-xl bg-white px-4 ring-1 ring-black/10 hover:ring-petrol">
          חיפוש
        </button>
      </form>

      {rows.length === 0 ? (
        <p className="mt-10 text-ink/60">
          {q ? "לא נמצאו לקוחות שמתאימים לחיפוש." : "עוד אין לקוחות. לקוחות נוצרים מהמרת ליד, או בכפתור \"לקוח חדש\"."}
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-black/5 text-ink/60">
              <tr>
                <th className="px-5 py-3 font-semibold">לקוח</th>
                <th className="px-5 py-3 font-semibold">סוג</th>
                <th className="px-5 py-3 font-semibold">עיר או אזור</th>
                <th className="px-5 py-3 font-semibold">איש קשר</th>
                <th className="px-5 py-3 font-semibold">טלפון</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-black/5 last:border-0 hover:bg-bg">
                  <td className="px-5 py-3">
                    <Link href={`/customers/${r.id}`} className="font-semibold text-petrol hover:underline">
                      {r.name}
                    </Link>
                  </td>
                  <td className="px-5 py-3">{r.type ?? ""}</td>
                  <td className="px-5 py-3">{r.area ?? ""}</td>
                  <td className="px-5 py-3">
                    {r.mainContact ?? ""}
                    {r.contactCount > 1 && <span className="text-ink/50"> +{r.contactCount - 1}</span>}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3" dir="ltr">
                    {formatPhone(r.mainPhone)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
