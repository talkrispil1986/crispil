import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CUSTOMER_TYPES } from "@/db/schema";
import { Icon } from "@/components/Icon";
import { StatTile } from "@/components/KpiCard";
import { StatusBadge } from "@/components/StatusBadge";
import {
  ATTENTION,
  CUSTOMER_SORTS,
  customerAreas,
  customerKpis,
  isCustomerSort,
  isCustomerType,
  IN_PROCESS,
  isStatusFilter,
  listCustomers,
  PAGE_SIZE,
  STATUS_FILTERS,
  type CustomerFilters as Filters,
  type CustomerStatus,
} from "@/lib/customers";
import { formatDate, todayInIsrael } from "@/lib/format";
import { CustomerFilters } from "./CustomerFilters";

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function CustomersPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">לקוחות</h1>
          <p className="mt-1 text-ink/60">ניהול קשרי לקוחות, הזדמנויות והתקשרויות עסקיות</p>
        </div>
        <Link
          href="/customers/new"
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-2.5 font-semibold text-white transition hover:bg-petrol"
        >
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

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

// ההצעה לפעולה הבאה כשלא נקבעה פעולה ידנית.
const SUGGESTED: Record<CustomerStatus, string | null> = {
  "פעיל": "ביצוע עבודה",
  "הצעת מחיר": "השלמה ושליחת הצעה",
  "ממתין למענה": "מעקב הצעה",
  "ליד חדש": "הכנת הצעת מחיר",
  "לא פעיל": null,
};

async function Customers({ searchParams }: { searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const sp = await searchParams;
  const today = todayInIsrael();

  const f: Filters = {
    q: one(sp.q) || undefined,
    type: isCustomerType(one(sp.type)) ? (one(sp.type) as Filters["type"]) : undefined,
    area: one(sp.area) || undefined,
    archived: one(sp.archived) === "1",
    status: isStatusFilter(one(sp.status)) ? (one(sp.status) as Filters["status"]) : undefined,
    sort: isCustomerSort(one(sp.sort)) ? (one(sp.sort) as Filters["sort"]) : undefined,
  };
  const requested = Number(one(sp.page));
  const page = Number.isInteger(requested) && requested > 1 ? requested : 1;

  const [{ rows, total }, kpis, areas] = await Promise.all([
    listCustomers(f, page, today),
    customerKpis(today),
    customerAreas(),
  ]);

  // כתובת עם הסינון הנוכחי, ושינויים עליו.
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ q: f.q, status: f.status, type: f.type, area: f.area, sort: f.sort })) {
    if (v) params.set(k, v);
  }
  if (f.archived) params.set("archived", "1");
  const hrefWith = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    return s ? `/customers?${s}` : "/customers";
  };
  // לחיצה על אריח מסננת לפיו, ולחיצה נוספת מבטלת את הסינון.
  const statusHref = (s: string) => (f.status === s ? "/customers" : `/customers?status=${encodeURIComponent(s)}`);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const filtered = Boolean(f.q || f.type || f.area || f.status);

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <StatTile label="סה״כ לקוחות" value={kpis.total} icon="team" tone="slate" href="/customers" />
        <StatTile label="לקוחות פעילים" value={kpis.active} icon="userCheck" tone="green" href={statusHref("פעיל")} on={f.status === "פעיל"} />
        <StatTile label="לידים חדשים" value={kpis.newLeads} icon="userPlus" tone="blue" href={`/leads?status=${encodeURIComponent("חדש")}`} />
        <StatTile
          label="בתהליך התקשרות"
          value={kpis.inProcess}
          icon="handshake"
          tone="gold"
          href={statusHref(IN_PROCESS)}
          on={f.status === IN_PROCESS}
        />
        <StatTile label="דורשים טיפול" value={kpis.attention} icon="alert" tone="red" href={statusHref(ATTENTION)} on={f.status === ATTENTION} />
      </div>

      <section className="mt-6 rounded-2xl bg-white shadow-sm ring-1 ring-black/10">
        <div className="p-4">
          <CustomerFilters
            key={params.toString()}
            q={f.q ?? ""}
            status={f.status ?? ""}
            type={f.type ?? ""}
            area={f.area ?? ""}
            archived={f.archived ?? false}
            sort={f.sort ?? "activity"}
            statuses={STATUS_FILTERS}
            types={CUSTOMER_TYPES}
            areas={areas}
            sorts={Object.entries(CUSTOMER_SORTS).map(([value, label]) => ({ value, label }))}
            exportHref={`/customers/export${params.size ? `?${params}` : ""}`}
          />
        </div>

        {rows.length === 0 ? (
          <div className="border-t border-black/5 p-10 text-center text-ink/60">
            {filtered ? (
              <>
                לא נמצאו לקוחות שמתאימים לסינון.{" "}
                <Link href={f.archived ? "/customers?archived=1" : "/customers"} className="text-petrol hover:underline">
                  ניקוי הסינון
                </Link>
              </>
            ) : f.archived ? (
              "אין לקוחות בארכיון."
            ) : (
              "עוד אין לקוחות. לקוחות נוצרים מהמרת ליד, או בכפתור \"לקוח חדש\"."
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right text-sm">
              <thead className="text-ink/55">
                <tr className="border-y border-black/5">
                  <th className="px-4 py-3 font-semibold">שם הלקוח</th>
                  <th className="px-4 py-3 font-semibold">סטטוס</th>
                  <th className="px-4 py-3 font-semibold">תחום שירות</th>
                  <th className="px-4 py-3 font-semibold">פעולה הבאה</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const due = r.nextActionOn !== null && r.nextActionOn <= today;
                  const suggestion = SUGGESTED[r.status];
                  return (
                    <tr key={r.id} className="relative border-b border-black/5 last:border-b-0 hover:bg-bg">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-bg text-ink/50 ring-1 ring-black/5">
                            <Icon name={r.type === "לקוח פרטי" ? "customer" : "building"} className="h-5 w-5" />
                          </span>
                          <div>
                            <Link
                              href={`/customers/${r.id}`}
                              className="font-semibold text-ink after:absolute after:inset-0 hover:text-petrol"
                            >
                              {r.name}
                            </Link>
                            <p className="text-xs text-ink/50">{[r.type, r.area].filter(Boolean).join(" · ") || "\u00a0"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={r.status} />
                          {r.attention && (
                            <span title={ATTENTION} className="text-red-600">
                              <Icon name="alert" className="h-4 w-4" />
                              <span className="sr-only">{ATTENTION}</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">{r.service ?? <span className="text-ink/35">—</span>}</td>
                      <td className="px-4 py-3">
                        {r.nextAction ? (
                          <>
                            <p>{r.nextAction}</p>
                            {r.nextActionOn && (
                              <p className={`text-xs ${due ? "font-semibold text-red-700" : "text-ink/50"}`}>
                                {due ? "הגיע המועד · " : ""}
                                {formatDate(r.nextActionOn)}
                              </p>
                            )}
                          </>
                        ) : suggestion ? (
                          <span className="text-ink/45">{suggestion}</span>
                        ) : (
                          <span className="text-ink/35">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 px-4 py-3 text-sm text-ink/60">
            <p>
              מציג {from}–{to} מתוך {total} לקוחות
            </p>
            {pages > 1 && (
              <nav className="flex items-center gap-1" aria-label="עמודים">
                <PageLink href={page > 1 ? hrefWith({ page: page > 2 ? String(page - 1) : null }) : null} label="הקודם">
                  <Icon name="chevronRight" className="h-4 w-4" />
                </PageLink>
                {pageWindow(page, pages).map((p) => (
                  <PageLink key={p} href={hrefWith({ page: p > 1 ? String(p) : null })} on={p === page} label={`עמוד ${p}`}>
                    {p}
                  </PageLink>
                ))}
                <PageLink href={page < pages ? hrefWith({ page: String(page + 1) }) : null} label="הבא">
                  <Icon name="chevronLeft" className="h-4 w-4" />
                </PageLink>
              </nav>
            )}
          </div>
        )}
      </section>
    </>
  );
}

// עד 5 מספרי עמודים סביב העמוד הנוכחי.
function pageWindow(page: number, pages: number) {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  return Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
}

function PageLink({ href, on, label, children }: { href: string | null; on?: boolean; label: string; children: React.ReactNode }) {
  const cls = "grid h-8 min-w-8 place-items-center rounded-lg px-2";
  if (!href) {
    return (
      <span className={`${cls} text-ink/25`} aria-hidden="true">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={on ? "page" : undefined}
      className={`${cls} ${on ? "bg-petrol/10 font-semibold text-petrol" : "hover:bg-bg hover:text-ink"}`}
    >
      {children}
    </Link>
  );
}
