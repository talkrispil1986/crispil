import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CUSTOMER_TYPES } from "@/db/schema";
import { Icon } from "@/components/Icon";
import { KpiCard } from "@/components/KpiCard";
import { primaryButton } from "@/components/ui";
import { customerAreas, customerKpis, isCustomerType, listCustomers } from "@/lib/customers";
import { formatDateTime, formatPhone } from "@/lib/format";
import { CustomerFilters } from "./CustomerFilters";

type Search = Promise<{ q?: string; type?: string; area?: string; archived?: string }>;

export default function CustomersPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">לקוחות</h1>
          <p className="mt-1 text-ink/60">כל הלקוחות, אנשי הקשר וההיסטוריה שלהם</p>
        </div>
        <Link href="/customers/new" className={`${primaryButton} inline-flex items-center gap-2`}>
          <Icon name="plus" className="h-4 w-4" />
          לקוח חדש
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-ink/60">טוען…</p>}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Customers({ searchParams }: { searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const sp = await searchParams;
  const type = isCustomerType(sp.type) ? sp.type : undefined;
  const archived = sp.archived === "1";
  const area = sp.area?.trim() || undefined;

  const [rows, kpis, areas] = await Promise.all([
    listCustomers({ q: sp.q, type, area, archived }),
    customerKpis(),
    customerAreas(),
  ]);
  const filtered = Boolean(sp.q?.trim() || type || area);

  const views = [
    { label: "פעילים", href: "/customers", n: kpis.total, on: !archived },
    { label: "בארכיון", href: "/customers?archived=1", n: kpis.archived, on: archived },
  ];

  return (
    <>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="לקוחות" value={kpis.total} icon="customer" />
        <KpiCard label="בטיפול" value={kpis.inCare} icon="job" hint="עם הצעה פתוחה או עבודה פעילה" />
        <KpiCard label="חדשים החודש" value={kpis.newThisMonth} icon="spark" />
        <KpiCard label="הצעות שממתינות לתשובה" value={kpis.awaiting} icon="quote" />
      </div>

      <section className="mt-8 rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/5 p-5">
          <nav className="flex gap-2" aria-label="פעילים או ארכיון">
            {views.map((v) => (
              <Link
                key={v.label}
                href={v.href}
                aria-current={v.on ? "page" : undefined}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  v.on ? "bg-petrol text-white" : "bg-bg ring-1 ring-black/10 hover:ring-petrol"
                }`}
              >
                {v.label} <span className={v.on ? "text-white/70" : "text-ink/50"}>{v.n}</span>
              </Link>
            ))}
          </nav>
          <div className="w-full lg:w-auto lg:flex-1 lg:max-w-2xl">
            <CustomerFilters
              q={sp.q ?? ""}
              type={type ?? ""}
              area={area ?? ""}
              archived={archived}
              types={CUSTOMER_TYPES}
              areas={areas}
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-10 text-center text-ink/60">
            {filtered ? (
              <>
                לא נמצאו לקוחות שמתאימים לסינון.{" "}
                <Link href={archived ? "/customers?archived=1" : "/customers"} className="text-petrol hover:underline">
                  ניקוי הסינון
                </Link>
              </>
            ) : archived ? (
              "אין לקוחות בארכיון."
            ) : (
              "עוד אין לקוחות. לקוחות נוצרים מהמרת ליד, או בכפתור \"לקוח חדש\"."
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-bg text-ink/60">
                <tr>
                  <th className="px-5 py-3 font-semibold">לקוח</th>
                  <th className="px-5 py-3 font-semibold">איש קשר</th>
                  <th className="px-5 py-3 font-semibold">טלפון</th>
                  <th className="px-5 py-3 font-semibold">הצעות פתוחות</th>
                  <th className="px-5 py-3 font-semibold">עבודות פעילות</th>
                  <th className="px-5 py-3 font-semibold">פעילות אחרונה</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-black/5 hover:bg-bg">
                    <td className="px-5 py-3">
                      <Link href={`/customers/${r.id}`} className="font-semibold text-petrol hover:underline">
                        {r.name}
                      </Link>
                      <p className="text-xs text-ink/50">{[r.type, r.area].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="px-5 py-3">
                      {r.mainContact ?? <span className="text-ink/40">—</span>}
                      {r.contactCount > 1 && <span className="text-ink/50"> +{r.contactCount - 1}</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {r.mainPhone ? (
                        <a href={`tel:${r.mainPhone}`} dir="ltr" className="hover:text-petrol hover:underline">
                          {formatPhone(r.mainPhone)}
                        </a>
                      ) : (
                        <span className="text-ink/40">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <Count n={r.openQuotes} />
                    </td>
                    <td className="px-5 py-3">
                      <Count n={r.activeJobs} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-ink/60">{formatDateTime(r.lastActivity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Count({ n }: { n: number }) {
  if (n === 0) return <span className="text-ink/30">0</span>;
  return <span className="inline-block min-w-7 rounded-full bg-sand/20 px-2 py-0.5 text-center font-semibold text-[#7a5a2f]">{n}</span>;
}
