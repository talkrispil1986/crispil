import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attendance, employeeCerts, employeeFiles, employees } from "@/db/schema";

// כמה ימים לפני התפוגה תעודה נכנסת ל"לחידוש בקרוב".
export const RENEW_WINDOW_DAYS = 60;

export type CertState = "פגה" | "לחידוש בקרוב" | "בתוקף" | "ללא תוקף";

export function certState(expiresOn: string | null, today: string): CertState {
  if (!expiresOn) return "ללא תוקף";
  if (expiresOn < today) return "פגה";
  return expiresOn <= addDays(today, RENEW_WINDOW_DAYS) ? "לחידוש בקרוב" : "בתוקף";
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// הפרש ימים בין שני תאריכים "YYYY-MM-DD" (חיובי = בעתיד).
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const EID = sql.raw('"employees"."id"');

// שעות בחודש (YYYY-MM) לפי שעון ישראל. משמרת פתוחה נספרת עד עכשיו.
const monthHoursSql = (month: string) => sql<number>`coalesce((
  select sum(extract(epoch from (coalesce(a.clock_out, now()) - a.clock_in))) / 3600
  from attendance a
  where a.employee_id = ${EID}
    and a.clock_in >= (${`${month}-01`}::date)::timestamp at time zone 'Asia/Jerusalem'
    and a.clock_in < ((${`${month}-01`}::date + interval '1 month'))::timestamp at time zone 'Asia/Jerusalem'
), 0)::float8`;

export async function listEmployees(opts: { inactive: boolean; today: string }) {
  const soon = addDays(opts.today, RENEW_WINDOW_DAYS);
  const month = opts.today.slice(0, 7);
  return db
    .select({
      id: employees.id,
      fullName: employees.fullName,
      role: employees.role,
      phone: employees.phone,
      employmentType: employees.employmentType,
      active: employees.active,
      expired: sql<number>`(select count(*) from employee_certs c where c.employee_id = ${EID} and c.expires_on < ${opts.today})::int`,
      soon: sql<number>`(select count(*) from employee_certs c where c.employee_id = ${EID} and c.expires_on >= ${opts.today} and c.expires_on <= ${soon})::int`,
      certs: sql<number>`(select count(*) from employee_certs c where c.employee_id = ${EID})::int`,
      nextExpiry: sql<string | null>`(select min(c.expires_on)::text from employee_certs c where c.employee_id = ${EID} and c.expires_on >= ${opts.today})`,
      // זמן הכניסה במילישניות, כשהעובד במשמרת.
      onShiftSince: sql<number | null>`(select (extract(epoch from max(a.clock_in)) * 1000)::float8 from attendance a where a.employee_id = ${EID} and a.clock_out is null)`,
      monthHours: monthHoursSql(month),
    })
    .from(employees)
    .where(eq(employees.active, !opts.inactive))
    .orderBy(asc(employees.fullName));
}

export async function teamKpis(today: string) {
  const soon = addDays(today, RENEW_WINDOW_DAYS);
  const { rows } = await db.execute<{ active: number; expired: number; soon: number; onShift: number }>(sql`
    select
      (select count(*) from employees where active)::int as "active",
      (select count(*) from employee_certs c join employees e on e.id = c.employee_id
        where e.active and c.expires_on < ${today})::int as "expired",
      (select count(*) from employee_certs c join employees e on e.id = c.employee_id
        where e.active and c.expires_on >= ${today} and c.expires_on <= ${soon})::int as "soon",
      (select count(distinct a.employee_id) from attendance a join employees e on e.id = a.employee_id
        where e.active and a.clock_out is null)::int as "onShift"
  `);
  return rows[0];
}

// תעודות של עובדים פעילים שפגו או שיפוגו בחלון החידוש, מהדחופה ביותר.
export async function certAlerts(today: string) {
  return db
    .select({
      id: employeeCerts.id,
      employeeId: employees.id,
      employeeName: employees.fullName,
      type: employeeCerts.type,
      name: employeeCerts.name,
      expiresOn: employeeCerts.expiresOn,
    })
    .from(employeeCerts)
    .innerJoin(employees, eq(employees.id, employeeCerts.employeeId))
    .where(and(eq(employees.active, true), sql`${employeeCerts.expiresOn} <= ${addDays(today, RENEW_WINDOW_DAYS)}`))
    .orderBy(asc(employeeCerts.expiresOn));
}

export async function onShiftNow() {
  return db
    .select({ employeeId: employees.id, fullName: employees.fullName, clockIn: attendance.clockIn })
    .from(attendance)
    .innerJoin(employees, eq(employees.id, attendance.employeeId))
    .where(sql`${attendance.clockOut} is null`)
    .orderBy(asc(attendance.clockIn));
}

export async function getEmployee(id: number, month: string) {
  const [employee] = await db.select().from(employees).where(eq(employees.id, id));
  if (!employee) return null;
  const from = sql`(${`${month}-01`}::date)::timestamp at time zone 'Asia/Jerusalem'`;
  const to = sql`((${`${month}-01`}::date + interval '1 month'))::timestamp at time zone 'Asia/Jerusalem'`;
  const [certs, files, shifts, open] = await Promise.all([
    db
      .select({
        id: employeeCerts.id,
        type: employeeCerts.type,
        name: employeeCerts.name,
        number: employeeCerts.number,
        issuedOn: employeeCerts.issuedOn,
        expiresOn: employeeCerts.expiresOn,
        notes: employeeCerts.notes,
        fileId: employeeCerts.fileId,
        fileName: employeeFiles.fileName,
        updatedAt: employeeCerts.updatedAt,
      })
      .from(employeeCerts)
      .leftJoin(employeeFiles, eq(employeeFiles.id, employeeCerts.fileId))
      .where(eq(employeeCerts.employeeId, id))
      .orderBy(sql`${employeeCerts.expiresOn} asc nulls last`, asc(employeeCerts.type)),
    // בלי תוכן הקובץ עצמו: הוא נטען רק כשפותחים אותו.
    db
      .select({
        id: employeeFiles.id,
        title: employeeFiles.title,
        fileName: employeeFiles.fileName,
        mimeType: employeeFiles.mimeType,
        size: employeeFiles.size,
        createdAt: employeeFiles.createdAt,
        certId: sql<number | null>`(select c.id from employee_certs c where c.file_id = ${sql.raw('"employee_files"."id"')} limit 1)`,
      })
      .from(employeeFiles)
      .where(eq(employeeFiles.employeeId, id))
      .orderBy(desc(employeeFiles.createdAt)),
    db
      .select()
      .from(attendance)
      .where(and(eq(attendance.employeeId, id), sql`${attendance.clockIn} >= ${from}`, sql`${attendance.clockIn} < ${to}`))
      .orderBy(desc(attendance.clockIn)),
    db
      .select({ id: attendance.id, clockIn: attendance.clockIn })
      .from(attendance)
      .where(and(eq(attendance.employeeId, id), sql`${attendance.clockOut} is null`))
      .limit(1),
  ]);
  // now: לחישוב משמרת פתוחה עד הרגע הזה.
  return { employee, certs, files, shifts, openShift: open[0] ?? null, now: Date.now() };
}

export async function getFile(id: number) {
  const [f] = await db.select().from(employeeFiles).where(eq(employeeFiles.id, id));
  return f ?? null;
}

// "פגה לפני 3 ימים" / "עוד 12 ימים".
export function expiryText(expiresOn: string, today: string) {
  const d = daysBetween(today, expiresOn);
  if (d < 0) return `פגה לפני ${-d} ימים`;
  if (d === 0) return "פגה היום";
  return d === 1 ? "פגה מחר" : `עוד ${d} ימים`;
}

