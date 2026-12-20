"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth";
import { db } from "@/db";
import { attendance, CERT_TYPES, EMPLOYEE_ROLES, employeeCerts, employeeFiles, employees, EMPLOYMENT_TYPES } from "@/db/schema";

export type FormState = { ok: boolean; message: string } | null;

const MAX_FILE = 4 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "image/heic": "HEIC",
  "image/heif": "HEIF",
};

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
const isDate = (v: string | null) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: string | null) => v !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function positiveInt(fd: FormData, key: string) {
  const n = Number(fd.get(key));
  if (!Number.isInteger(n) || n <= 0) throw new Error(`Invalid ${key}`);
  return n;
}

async function assertUser() {
  if (!(await requireUser())) throw new Error("Unauthorized");
}

function refresh(employeeId?: number) {
  revalidatePath("/team");
  revalidatePath("/");
  if (employeeId) revalidatePath(`/team/${employeeId}`);
}

type EmployeeInput = Omit<typeof employees.$inferInsert, "id" | "active" | "createdAt" | "updatedAt">;

function employeeFields(fd: FormData): { error: string } | EmployeeInput {
  const firstName = text(fd, "firstName");
  const lastName = text(fd, "lastName");
  if (!firstName) return { error: "צריך שם פרטי." };
  if (!lastName) return { error: "צריך שם משפחה." };
  const roles = fd.getAll("roles").filter((r): r is string => typeof r === "string");
  if (roles.some((r) => !(EMPLOYEE_ROLES as readonly string[]).includes(r))) return { error: "תפקיד לא תקין." };
  const employmentType = text(fd, "employmentType");
  if (employmentType && !(EMPLOYMENT_TYPES as readonly string[]).includes(employmentType))
    return { error: "סוג העסקה לא תקין." };
  const idNumber = text(fd, "idNumber")?.replace(/[\s-]/g, "") ?? null;
  if (idNumber && !/^\d{5,9}$/.test(idNumber)) return { error: "תעודת זהות: עד 9 ספרות." };
  const email = text(fd, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "כתובת המייל לא תקינה." };
  const addr = { street: text(fd, "street"), houseNumber: text(fd, "houseNumber"), city: text(fd, "city"), zip: text(fd, "zip") };
  if (addr.zip && !/^\d{5}(\d{2})?$/.test(addr.zip.replace(/\s/g, ""))) return { error: "מיקוד: 7 ספרות (או 5)." };
  if (addr.zip) addr.zip = addr.zip.replace(/\s/g, "");
  const line1 = [addr.street, addr.houseNumber].filter(Boolean).join(" ");
  const line2 = [addr.city, addr.zip].filter(Boolean).join(" ");
  const dates = { birthDate: text(fd, "birthDate"), startDate: text(fd, "startDate"), endDate: text(fd, "endDate") };
  if (!Object.values(dates).every(isDate)) return { error: "תאריך לא תקין." };
  if (dates.startDate && dates.endDate && dates.endDate < dates.startDate)
    return { error: "תאריך הסיום לפני תאריך ההתחלה." };
  return {
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    // לפי סדר הרשימה, לא לפי סדר הסימון.
    role: EMPLOYEE_ROLES.filter((r) => roles.includes(r)).join(", ") || null,
    employmentType: employmentType as EmployeeInput["employmentType"],
    idNumber: idNumber ? idNumber.padStart(9, "0") : null,
    phone: text(fd, "phone"),
    email,
    ...addr,
    address: [line1, line2].filter(Boolean).join(", ") || null,
    emergencyFirstName: text(fd, "emergencyFirstName"),
    emergencyLastName: text(fd, "emergencyLastName"),
    emergencyName: [text(fd, "emergencyFirstName"), text(fd, "emergencyLastName")].filter(Boolean).join(" ") || null,
    emergencyPhone: text(fd, "emergencyPhone"),
    notes: text(fd, "notes"),
    ...dates,
  };
}

// יצירת עובד בלי מעבר לכרטיס: הטופס מעלה אחר כך כל תעודה ומסמך בבקשה נפרדת (מגבלת 4MB לבקשה).
export async function createEmployee(fd: FormData): Promise<{ error: string } | { id: number }> {
  await assertUser();
  const e = employeeFields(fd);
  if ("error" in e) return { error: e.error };
  const [row] = await db.insert(employees).values(e).returning({ id: employees.id });
  refresh(row.id);
  return { id: row.id };
}

export async function updateEmployee(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const id = positiveInt(fd, "id");
  const e = employeeFields(fd);
  if ("error" in e) return { ok: false, message: e.error };
  await db.update(employees).set(e).where(eq(employees.id, id));
  refresh(id);
  return { ok: true, message: "נשמר." };
}

export async function setEmployeeActive(id: number, active: boolean) {
  await assertUser();
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid id");
  await db.update(employees).set({ active }).where(eq(employees.id, id));
  refresh(id);
}

// ---------- קבצים ----------

async function saveFile(employeeId: number, file: File, title: string | null) {
  const mimeType = file.type || "application/octet-stream";
  const data = Buffer.from(await file.arrayBuffer());
  const [row] = await db
    .insert(employeeFiles)
    .values({ employeeId, title: title ?? file.name, fileName: file.name, mimeType, size: file.size, data })
    .returning({ id: employeeFiles.id });
  return row.id;
}

function checkFile(v: FormDataEntryValue | null): { error: string } | File | null {
  if (!(v instanceof File) || v.size === 0) return null;
  if (v.size > MAX_FILE) return { error: "הקובץ גדול מ-4MB. אפשר לצלם שוב באיכות נמוכה יותר או לשמור כ-PDF." };
  if (!FILE_TYPES[v.type]) return { error: "אפשר להעלות PDF או תמונה (JPG, PNG, WEBP, HEIC)." };
  return v;
}

export async function uploadFile(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const employeeId = positiveInt(fd, "employeeId");
  const file = checkFile(fd.get("file"));
  if (!file) return { ok: false, message: "בחרי קובץ." };
  if ("error" in file) return { ok: false, message: file.error };
  await saveFile(employeeId, file, text(fd, "title"));
  refresh(employeeId);
  return { ok: true, message: "הקובץ הועלה." };
}

export async function deleteFile(fd: FormData) {
  await assertUser();
  const id = positiveInt(fd, "fileId");
  const employeeId = positiveInt(fd, "employeeId");
  await db.delete(employeeFiles).where(and(eq(employeeFiles.id, id), eq(employeeFiles.employeeId, employeeId)));
  refresh(employeeId);
}

// ---------- תעודות ----------

function certFields(fd: FormData) {
  const type = text(fd, "type");
  if (!type || !(CERT_TYPES as readonly string[]).includes(type)) return { error: "בחרי סוג תעודה." } as const;
  const name = text(fd, "name");
  if (type === "אחר" && !name) return { error: "כתבי את שם התעודה." } as const;
  const issuedOn = text(fd, "issuedOn");
  const expiresOn = text(fd, "expiresOn");
  if (!isDate(issuedOn) || !isDate(expiresOn)) return { error: "תאריך לא תקין." } as const;
  if (issuedOn && expiresOn && expiresOn < issuedOn) return { error: "תאריך התפוגה לפני תאריך ההנפקה." } as const;
  return {
    type: type as (typeof CERT_TYPES)[number],
    name,
    number: text(fd, "number"),
    issuedOn,
    expiresOn,
    notes: text(fd, "notes"),
  };
}

export async function saveCert(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const employeeId = positiveInt(fd, "employeeId");
  const certId = fd.get("certId") ? positiveInt(fd, "certId") : null;
  const c = certFields(fd);
  if ("error" in c) return { ok: false, message: c.error! };
  const file = checkFile(fd.get("file"));
  if (file && "error" in file) return { ok: false, message: file.error };

  const fileId = file ? await saveFile(employeeId, file, c.type === "אחר" ? c.name : c.type) : undefined;
  if (certId) {
    await db
      .update(employeeCerts)
      .set({ ...c, ...(fileId ? { fileId } : {}) })
      .where(and(eq(employeeCerts.id, certId), eq(employeeCerts.employeeId, employeeId)));
  } else {
    await db.insert(employeeCerts).values({ employeeId, ...c, fileId: fileId ?? null });
  }
  refresh(employeeId);
  return { ok: true, message: certId ? "נשמר." : "התעודה נוספה." };
}

export async function deleteCert(fd: FormData) {
  await assertUser();
  const id = positiveInt(fd, "certId");
  const employeeId = positiveInt(fd, "employeeId");
  // הקובץ המצורף נשאר בלשונית "מסמכים" ואפשר למחוק אותו שם.
  await db.delete(employeeCerts).where(and(eq(employeeCerts.id, id), eq(employeeCerts.employeeId, employeeId)));
  refresh(employeeId);
}

// ---------- נוכחות ----------

export async function clockIn(employeeId: number) {
  await assertUser();
  if (!Number.isInteger(employeeId) || employeeId <= 0) throw new Error("Invalid id");
  const open = await db
    .select({ id: attendance.id })
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), isNull(attendance.clockOut)))
    .limit(1);
  if (open.length === 0) await db.insert(attendance).values({ employeeId, clockIn: new Date() });
  refresh(employeeId);
}

export async function clockOut(employeeId: number) {
  await assertUser();
  if (!Number.isInteger(employeeId) || employeeId <= 0) throw new Error("Invalid id");
  await db
    .update(attendance)
    .set({ clockOut: new Date() })
    .where(and(eq(attendance.employeeId, employeeId), isNull(attendance.clockOut)));
  refresh(employeeId);
}

// דיווח או תיקון ידני: תאריך, שעת כניסה ושעת יציאה בשעון ישראל. יציאה לפני כניסה = משמרת שעברה חצות.
export async function saveShift(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertUser();
  const employeeId = positiveInt(fd, "employeeId");
  const shiftId = fd.get("shiftId") ? positiveInt(fd, "shiftId") : null;
  const day = text(fd, "day");
  const inT = text(fd, "in");
  const outT = text(fd, "out");
  if (!day || !isDate(day)) return { ok: false, message: "בחרי תאריך." };
  if (!isTime(inT)) return { ok: false, message: "שעת כניסה לא תקינה." };
  if (outT !== null && !isTime(outT)) return { ok: false, message: "שעת יציאה לא תקינה." };
  if (outT === inT) return { ok: false, message: "שעת היציאה זהה לשעת הכניסה." };

  const local = (t: string) => sql`(${`${day} ${t}`}::timestamp at time zone 'Asia/Jerusalem')`;
  const clockInSql = local(inT!);
  const clockOutSql = outT
    ? outT < inT!
      ? sql`(${local(outT)} + interval '1 day')`
      : local(outT)
    : sql`null`;
  const note = text(fd, "note");

  if (!outT) {
    // משמרת פתוחה אחת לכל עובד לכל היותר.
    const open = await db
      .select({ id: attendance.id })
      .from(attendance)
      .where(and(eq(attendance.employeeId, employeeId), isNull(attendance.clockOut)));
    if (open.some((o) => o.id !== shiftId)) return { ok: false, message: "יש כבר משמרת פתוחה. צריך שעת יציאה." };
  }

  if (shiftId) {
    await db.execute(sql`update attendance set clock_in = ${clockInSql}, clock_out = ${clockOutSql}, note = ${note}, updated_at = now()
      where id = ${shiftId} and employee_id = ${employeeId}`);
  } else {
    await db.execute(sql`insert into attendance (employee_id, clock_in, clock_out, note)
      values (${employeeId}, ${clockInSql}, ${clockOutSql}, ${note})`);
  }
  refresh(employeeId);
  return { ok: true, message: shiftId ? "נשמר." : "המשמרת נוספה." };
}

export async function deleteShift(fd: FormData) {
  await assertUser();
  const id = positiveInt(fd, "shiftId");
  const employeeId = positiveInt(fd, "employeeId");
  await db.delete(attendance).where(and(eq(attendance.id, id), eq(attendance.employeeId, employeeId)));
  refresh(employeeId);
}
