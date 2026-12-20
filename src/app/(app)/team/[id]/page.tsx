import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CERT_TYPES, EMPLOYEE_ROLES, EMPLOYMENT_TYPES } from "@/db/schema";
import { CertBadge } from "@/components/CertBadge";
import { Icon } from "@/components/Icon";
import { formatDate, formatDateTime, formatHours, formatPhone, formatTime, isoDateInIsrael, todayInIsrael } from "@/lib/format";
import { certState, daysBetween, expiryText, getEmployee } from "@/lib/team";
import {
  CertEditToggle,
  CertForm,
  ClockButton,
  DeleteFileButton,
  EditEmployeeForm,
  EmployeeActiveToggle,
  ShiftEditToggle,
  ShiftForm,
  UploadFileForm,
} from "../TeamForms";

type Params = Promise<{ id: string }>;
type Search = Promise<{ tab?: string; month?: string; failed?: string }>;

const TABS = [
  { key: "details", label: "פרטים" },
  { key: "certs", label: "תעודות" },
  { key: "files", label: "מסמכים" },
  { key: "attendance", label: "נוכחות" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const MONTH = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric", timeZone: "UTC" });
const WEEKDAY = new Intl.DateTimeFormat("he-IL", { weekday: "short", timeZone: "UTC" });
const shiftMonth = (m: string, delta: number) => {
  const d = new Date(`${m}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
};
const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);

export default function EmployeePage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-ink/60">טוען…</p>}>
      <Employee params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Employee({ params, searchParams }: { params: Params; searchParams: Search }) {
  if (!(await requireUser())) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sp = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === sp.tab) ? (sp.tab as TabKey) : "details";
  const today = todayInIsrael();
  const thisMonth = today.slice(0, 7);
  const month = sp.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) && sp.month <= thisMonth ? sp.month : thisMonth;

  const data = await getEmployee(id, month);
  if (!data) notFound();
  const { employee: e, certs, files, shifts, openShift, now } = data;
  const href = (key: TabKey, extra = "") => `/team/${e.id}${key === "details" ? (extra ? `?${extra}` : "") : `?tab=${key}${extra ? `&${extra}` : ""}`}`;

  const expired = certs.filter((c) => certState(c.expiresOn, today) === "פגה").length;
  const soon = certs.filter((c) => certState(c.expiresOn, today) === "לחידוש בקרוב").length;
  const hours = (s: { clockIn: Date; clockOut: Date | null }) => ((s.clockOut?.getTime() ?? now) - s.clockIn.getTime()) / 3_600_000;
  const monthHours = shifts.reduce((t, s) => t + hours(s), 0);
  const days = new Set(shifts.map((s) => isoDateInIsrael(s.clockIn))).size;
  const age = e.birthDate ? Math.floor(daysBetween(e.birthDate, today) / 365.25) : null;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/team" className="text-sm text-ink/50 hover:text-petrol">
            צוות
          </Link>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h1 className="text-3xl font-bold">{e.fullName}</h1>
            <span className="text-ink/50">/ כרטיס עובד</span>
            {expired > 0 && (
              <span className="self-center">
                <CertBadge state="פגה">{expired === 1 ? "תעודה פגה" : `${expired} תעודות פגו`}</CertBadge>
              </span>
            )}
            {expired === 0 && soon > 0 && (
              <span className="self-center">
                <CertBadge state="לחידוש בקרוב">{soon === 1 ? "תעודה לחידוש" : `${soon} תעודות לחידוש`}</CertBadge>
              </span>
            )}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-ink/80">
            <span className="font-semibold">{[e.role, e.employmentType].filter(Boolean).join(" · ") || "תפקיד לא צוין"}</span>
            {e.phone && (
              <>
                <span className="text-ink/30">/</span>
                <a href={`tel:${e.phone}`} dir="ltr" className="hover:text-petrol hover:underline">
                  {formatPhone(e.phone)}
                </a>
              </>
            )}
            {e.email && (
              <>
                <span className="text-ink/30">/</span>
                <a href={`mailto:${e.email}`} dir="ltr" className="hover:text-petrol hover:underline">
                  {e.email}
                </a>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-6">
          {openShift && <span className="text-sm text-emerald-700">במשמרת מ-{formatTime(openShift.clockIn)}</span>}
          {e.active && <ClockButton employeeId={e.id} onShift={!!openShift} />}
          <EmployeeActiveToggle key={String(e.active)} id={e.id} active={e.active} />
        </div>
      </header>

      {Number(sp.failed) > 0 && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
          העובד נשמר, אבל {Number(sp.failed) === 1 ? "פריט אחד" : `${Number(sp.failed)} פריטים`} (תעודה או מסמך) לא נשמרו. בדקי מה חסר בלשוניות
          &quot;תעודות&quot; ו&quot;מסמכים&quot; והוסיפי שוב.
        </p>
      )}

      <section className="grid grid-cols-2 gap-4 rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-black/5 sm:grid-cols-4">
        <Fact label="תעודת זהות" value={e.idNumber} ltr />
        <Fact label="גיל" value={age !== null ? `${age} (${formatDate(e.birthDate)})` : null} />
        <Fact label="בצוות מ" value={formatDate(e.startDate) || null} />
        <Fact
          label="חירום"
          value={e.emergencyName || e.emergencyPhone ? [e.emergencyName, formatPhone(e.emergencyPhone)].filter(Boolean).join(" · ") : null}
        />
      </section>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
        <nav className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-black/10 px-4" aria-label="לשוניות כרטיס עובד">
          {TABS.map((t) => {
            const on = t.key === tab;
            const n = t.key === "certs" ? certs.length : t.key === "files" ? files.length : undefined;
            return (
              <Link
                key={t.key}
                href={href(t.key)}
                aria-current={on ? "page" : undefined}
                className={`-mb-px whitespace-nowrap border-b-2 px-5 py-4 text-[15px] transition ${
                  on ? "border-petrol font-semibold text-petrol" : "border-transparent text-ink/70 hover:text-ink"
                }`}
              >
                {t.label}
                {n ? <span className="ms-1.5 text-ink/40">{n}</span> : null}
                {t.key === "certs" && expired > 0 && <span className="ms-1.5 inline-block h-2 w-2 rounded-full bg-red-500" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-6 lg:p-8">
          {tab === "details" && (
            <>
              <p className="mb-6 text-sm text-ink/50">
                נוסף ב-{formatDateTime(e.createdAt).split(" · ")[0]} · עודכן לאחרונה: {formatDateTime(e.updatedAt)}
              </p>
              <EditEmployeeForm key={e.updatedAt.toISOString()} employee={e} types={EMPLOYMENT_TYPES} roles={EMPLOYEE_ROLES} />
            </>
          )}

          {tab === "certs" && (
            <div className="space-y-6">
              {certs.length === 0 ? (
                <p className="text-ink/60">עוד אין תעודות לעובד הזה.</p>
              ) : (
                <ul className="divide-y divide-black/5">
                  {certs.map((c) => {
                    const state = certState(c.expiresOn, today);
                    return (
                      <li key={`${c.id}-${c.updatedAt.toISOString()}`} className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {c.type === "אחר" ? c.name : c.type}
                            {c.type !== "אחר" && c.name && <span className="font-normal text-ink/60"> · {c.name}</span>}
                          </p>
                          <p className="text-sm text-ink/60">
                            {[
                              c.number && `מס׳ ${c.number}`,
                              c.issuedOn && `הונפקה ${formatDate(c.issuedOn)}`,
                              c.expiresOn && `בתוקף עד ${formatDate(c.expiresOn)}`,
                              c.notes,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-4">
                          <CertBadge state={state}>{c.expiresOn && state !== "בתוקף" ? expiryText(c.expiresOn, today) : state}</CertBadge>
                          {c.fileId ? (
                            <a href={`/team/files/${c.fileId}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-petrol hover:underline">
                              <Icon name="file" className="h-4 w-4" />
                              צילום
                            </a>
                          ) : (
                            <span className="text-sm text-ink/40">אין צילום</span>
                          )}
                          <CertEditToggle employeeId={e.id} cert={c} types={CERT_TYPES} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div>
                <h2 className="mb-3 text-lg font-semibold text-petrol">תעודה חדשה</h2>
                <CertForm key={certs.length} employeeId={e.id} types={CERT_TYPES} />
              </div>
            </div>
          )}

          {tab === "files" && (
            <div className="space-y-6">
              {files.length === 0 ? (
                <p className="text-ink/60">עוד אין מסמכים. אפשר להעלות חוזה, צילום תעודת זהות, טופס 101 וכו׳.</p>
              ) : (
                <ul className="divide-y divide-black/5">
                  {files.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <a href={`/team/files/${f.id}`} target="_blank" rel="noopener" className="flex min-w-0 items-center gap-2 font-semibold hover:text-petrol hover:underline">
                        <Icon name="file" className="h-5 w-5 shrink-0 text-ink/50" />
                        <span className="truncate">{f.title}</span>
                      </a>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-ink/60">
                        {f.certId && <span className="rounded-full bg-petrol/10 px-2 py-0.5 text-xs text-petrol">מצורף לתעודה</span>}
                        <span dir="ltr">{f.fileName}</span>
                        <span>{kb(f.size)}</span>
                        <span>{formatDateTime(f.createdAt).split(" · ")[0]}</span>
                        <a href={`/team/files/${f.id}?download=1`} className="text-petrol hover:underline">
                          הורדה
                        </a>
                        <DeleteFileButton employeeId={e.id} fileId={f.id} title={f.title} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div>
                <h2 className="mb-3 text-lg font-semibold text-petrol">העלאת מסמך</h2>
                <UploadFileForm key={files.length} employeeId={e.id} />
              </div>
            </div>
          )}

          {tab === "attendance" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Link href={href("attendance", `month=${shiftMonth(month, -1)}`)} aria-label="החודש הקודם" className="grid h-9 w-9 place-items-center rounded-lg ring-1 ring-black/10 hover:bg-bg">
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </Link>
                  <h2 className="min-w-36 text-center text-xl font-bold">{MONTH.format(new Date(`${month}-01T00:00:00Z`))}</h2>
                  {month < thisMonth ? (
                    <Link href={href("attendance", `month=${shiftMonth(month, 1)}`)} aria-label="החודש הבא" className="grid h-9 w-9 place-items-center rounded-lg ring-1 ring-black/10 hover:bg-bg">
                      <Icon name="chevronLeft" className="h-4 w-4" />
                    </Link>
                  ) : (
                    <span className="h-9 w-9" />
                  )}
                </div>
                <div className="flex gap-8 text-center">
                  <div>
                    <p className="text-2xl font-bold">{formatHours(monthHours)}</p>
                    <p className="text-sm text-ink/60">שעות</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{days}</p>
                    <p className="text-sm text-ink/60">ימי עבודה</p>
                  </div>
                </div>
              </div>

              {shifts.length === 0 ? (
                <p className="py-6 text-center text-ink/60">אין משמרות בחודש הזה.</p>
              ) : (
                <ul className="divide-y divide-black/5 border-y border-black/5">
                  {shifts.map((s) => {
                    const day = isoDateInIsrael(s.clockIn);
                    return (
                      <li key={`${s.id}-${s.updatedAt.toISOString()}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
                        <span className="w-28 font-semibold">
                          {WEEKDAY.format(new Date(`${day}T00:00:00Z`))} {formatDate(day).slice(0, 5)}
                        </span>
                        <span dir="ltr" className="w-28 text-right">
                          {formatTime(s.clockIn)} – {s.clockOut ? formatTime(s.clockOut) : "…"}
                        </span>
                        <span className={`w-16 font-semibold ${s.clockOut ? "" : "text-emerald-700"}`}>{formatHours(hours(s))}</span>
                        <span className="min-w-0 flex-1 truncate text-ink/60">{s.clockOut ? s.note : s.note ?? "במשמרת עכשיו"}</span>
                        <div className="basis-full sm:basis-auto">
                          <ShiftEditToggle
                            employeeId={e.id}
                            today={today}
                            shift={{ id: s.id, day, in: formatTime(s.clockIn), out: s.clockOut ? formatTime(s.clockOut) : null, note: s.note }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div>
                <h2 className="mb-1 text-lg font-semibold text-petrol">דיווח ידני</h2>
                <p className="mb-3 text-sm text-ink/55">לשכחה של כניסה או יציאה. יציאה מוקדמת משעת הכניסה נחשבת למחרת (משמרת לילה).</p>
                <ShiftForm key={shifts.length} employeeId={e.id} today={today} />
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Fact({ label, value, ltr }: { label: string; value: string | null; ltr?: boolean }) {
  return (
    <div>
      <p className="text-ink/55">{label}</p>
      <p className="mt-0.5 font-semibold" dir={ltr ? "ltr" : undefined}>
        <span className={ltr ? "block text-right" : undefined}>{value || "—"}</span>
      </p>
    </div>
  );
}
