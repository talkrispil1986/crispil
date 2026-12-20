"use client";

import { useActionState, useState, useTransition } from "react";
import { field, FormMessage, label, primaryButton, secondaryButton } from "@/components/ui";
import { submitWithoutReset } from "@/lib/forms";
import {
  clockIn,
  clockOut,
  createEmployee,
  deleteCert,
  deleteFile,
  deleteShift,
  saveCert,
  saveShift,
  setEmployeeActive,
  updateEmployee,
  uploadFile,
} from "./actions";

const FILE_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic";

type Employee = {
  id: number;
  fullName: string;
  role: string | null;
  employmentType: string | null;
  idNumber: string | null;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  startDate: string | null;
  endDate: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  notes: string | null;
};

function EmployeeFields({ e, types }: { e?: Employee; types: readonly string[] }) {
  const ltr = `${field} text-right`;
  return (
    <>
      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-semibold text-petrol">פרטים אישיים</legend>
        <label className={label}>
          שם מלא
          <input name="fullName" required defaultValue={e?.fullName} className={field} />
        </label>
        <label className={label}>
          תעודת זהות
          <input name="idNumber" inputMode="numeric" dir="ltr" defaultValue={e?.idNumber ?? ""} className={ltr} />
        </label>
        <label className={label}>
          תאריך לידה
          <input name="birthDate" type="date" defaultValue={e?.birthDate ?? ""} className={field} />
        </label>
        <label className={label}>
          טלפון
          <input name="phone" type="tel" dir="ltr" defaultValue={e?.phone ?? ""} className={ltr} />
        </label>
        <label className={label}>
          מייל
          <input name="email" type="email" dir="ltr" defaultValue={e?.email ?? ""} className={ltr} />
        </label>
        <label className={label}>
          כתובת
          <input name="address" defaultValue={e?.address ?? ""} className={field} />
        </label>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-4">
        <legend className="mb-3 text-sm font-semibold text-petrol">העסקה</legend>
        <label className={label}>
          תפקיד
          <input name="role" defaultValue={e?.role ?? ""} placeholder="למשל: צוללן, מפעיל סירה" className={field} />
        </label>
        <label className={label}>
          סוג העסקה
          <select name="employmentType" defaultValue={e?.employmentType ?? ""} className={field}>
            <option value="">לא צוין</option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          תחילת עבודה
          <input name="startDate" type="date" defaultValue={e?.startDate ?? ""} className={field} />
        </label>
        <label className={label}>
          סיום עבודה
          <input name="endDate" type="date" defaultValue={e?.endDate ?? ""} className={field} />
        </label>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-semibold text-petrol">איש קשר לחירום</legend>
        <label className={label}>
          שם
          <input name="emergencyName" defaultValue={e?.emergencyName ?? ""} className={field} />
        </label>
        <label className={label}>
          טלפון
          <input name="emergencyPhone" type="tel" dir="ltr" defaultValue={e?.emergencyPhone ?? ""} className={ltr} />
        </label>
      </fieldset>
      <label className={label}>
        הערות
        <textarea name="notes" rows={3} defaultValue={e?.notes ?? ""} className={field} />
      </label>
    </>
  );
}

export function NewEmployeeForm({ types }: { types: readonly string[] }) {
  const [state, action, pending] = useActionState(createEmployee, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-8">
      <EmployeeFields types={types} />
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "יצירת עובד"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EditEmployeeForm({ employee, types }: { employee: Employee; types: readonly string[] }) {
  const [state, action, pending] = useActionState(updateEmployee, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-8">
      <input type="hidden" name="id" value={employee.id} />
      <EmployeeFields e={employee} types={types} />
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "שמירה"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EmployeeActiveToggle({ id, active }: { id: number; active: boolean }) {
  const [on, setOn] = useState(active);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="עובד פעיל"
      disabled={pending}
      title={on ? "כיבוי מעביר את העובד ללא פעילים ומוציא אותו מבקרת התעודות" : "העובד לא פעיל"}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(() => setEmployeeActive(id, next));
      }}
      className="inline-flex items-center gap-2 text-sm font-semibold text-ink/80 disabled:opacity-60"
    >
      <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-emerald-500" : "bg-black/20"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "start-[22px]" : "start-0.5"}`} />
      </span>
      {on ? "עובד פעיל" : "לא פעיל"}
    </button>
  );
}

// כפתור שעון: כניסה כשאין משמרת פתוחה, יציאה כשיש.
export function ClockButton({ employeeId, onShift, compact }: { employeeId: number; onShift: boolean; compact?: boolean }) {
  const [pending, start] = useTransition();
  const size = compact ? "px-3 py-1 text-xs" : "px-5 py-2 text-sm";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => (onShift ? clockOut(employeeId) : clockIn(employeeId)))}
      className={`relative z-10 whitespace-nowrap rounded-full font-semibold transition disabled:opacity-50 ${size} ${
        onShift ? "bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100" : "bg-emerald-600 text-white hover:bg-emerald-700"
      }`}
    >
      {pending ? "…" : onShift ? "יציאה" : "כניסה"}
    </button>
  );
}

function ConfirmDelete({
  action,
  fields,
  question,
  text = "מחיקה",
}: {
  action: (fd: FormData) => Promise<void>;
  fields: Record<string, number>;
  question: string;
  text?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(question)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" className="text-sm text-red-700 hover:underline">
        {text}
      </button>
    </form>
  );
}

// ---------- תעודות ----------

type Cert = {
  id: number;
  type: string;
  name: string | null;
  number: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  notes: string | null;
  fileName: string | null;
};

export function CertForm({
  employeeId,
  cert,
  types,
  onDone,
}: {
  employeeId: number;
  cert?: Cert;
  types: readonly string[];
  onDone?: () => void;
}) {
  const [type, setType] = useState(cert?.type ?? "");
  const [state, action, pending] = useActionState(saveCert, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4 rounded-xl bg-bg p-4">
      <input type="hidden" name="employeeId" value={employeeId} />
      {cert && <input type="hidden" name="certId" value={cert.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={label}>
          סוג התעודה
          <select name="type" required value={type} onChange={(e) => setType(e.target.value)} className={field}>
            <option value="" disabled>
              בחירה…
            </option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {type === "אחר" ? "שם התעודה" : "פירוט (לא חובה)"}
          <input name="name" required={type === "אחר"} defaultValue={cert?.name ?? ""} placeholder="למשל: דרגה, סוג רישיון" className={field} />
        </label>
        <label className={label}>
          מספר תעודה
          <input name="number" dir="ltr" defaultValue={cert?.number ?? ""} className={`${field} text-right`} />
        </label>
        <label className={label}>
          תאריך הנפקה
          <input name="issuedOn" type="date" defaultValue={cert?.issuedOn ?? ""} className={field} />
        </label>
        <label className={label}>
          בתוקף עד
          <input name="expiresOn" type="date" defaultValue={cert?.expiresOn ?? ""} className={field} />
          <span className="mt-1 block text-xs font-normal text-ink/50">ריק = תעודה בלי תפוגה</span>
        </label>
        <label className={label}>
          {cert?.fileName ? "החלפת הקובץ" : "צילום התעודה"}
          <input name="file" type="file" accept={FILE_ACCEPT} className={`${field} text-sm`} />
          <span className="mt-1 block text-xs font-normal text-ink/50">PDF או תמונה, עד 4MB</span>
        </label>
      </div>
      <label className={label}>
        הערות
        <input name="notes" defaultValue={cert?.notes ?? ""} className={field} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : cert ? "שמירה" : "הוספת תעודה"}
        </button>
        {onDone && (
          <button type="button" onClick={onDone} className={secondaryButton}>
            ביטול
          </button>
        )}
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function CertEditToggle({ employeeId, cert, types }: { employeeId: number; cert: Cert; types: readonly string[] }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => setOpen(true)} className="text-sm text-petrol hover:underline">
          עריכה
        </button>
        <ConfirmDelete
          action={deleteCert}
          fields={{ certId: cert.id, employeeId }}
          question={`למחוק את התעודה "${cert.name ?? cert.type}"? הקובץ המצורף יישאר בלשונית מסמכים.`}
        />
      </div>
    );
  return (
    <div className="w-full">
      <CertForm employeeId={employeeId} cert={cert} types={types} onDone={() => setOpen(false)} />
    </div>
  );
}

// ---------- מסמכים ----------

export function UploadFileForm({ employeeId }: { employeeId: number }) {
  const [state, action, pending] = useActionState(uploadFile, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-wrap items-end gap-3 rounded-xl bg-bg p-4">
      <input type="hidden" name="employeeId" value={employeeId} />
      <label className={`${label} min-w-56 flex-1`}>
        שם המסמך
        <input name="title" placeholder="למשל: חוזה העסקה, צילום ת.ז., טופס 101" className={field} />
      </label>
      <label className={`${label} min-w-56 flex-1`}>
        קובץ
        <input name="file" type="file" required accept={FILE_ACCEPT} className={`${field} text-sm`} />
      </label>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "מעלה…" : "העלאה"}
      </button>
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function DeleteFileButton({ employeeId, fileId, title }: { employeeId: number; fileId: number; title: string }) {
  return (
    <ConfirmDelete
      action={deleteFile}
      fields={{ fileId, employeeId }}
      question={`למחוק את "${title}"? אי אפשר לשחזר.`}
    />
  );
}

// ---------- נוכחות ----------

type Shift = { id: number; day: string; in: string; out: string | null; note: string | null };

export function ShiftForm({ employeeId, shift, today, onDone }: { employeeId: number; shift?: Shift; today: string; onDone?: () => void }) {
  const [state, action, pending] = useActionState(saveShift, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-wrap items-end gap-3 rounded-xl bg-bg p-4">
      <input type="hidden" name="employeeId" value={employeeId} />
      {shift && <input type="hidden" name="shiftId" value={shift.id} />}
      <label className={label}>
        תאריך
        <input name="day" type="date" required defaultValue={shift?.day ?? today} max={today} className={field} />
      </label>
      <label className={label}>
        כניסה
        <input name="in" type="time" required defaultValue={shift?.in ?? ""} className={field} />
      </label>
      <label className={label}>
        יציאה
        <input name="out" type="time" defaultValue={shift?.out ?? ""} className={field} />
      </label>
      <label className={`${label} min-w-48 flex-1`}>
        הערה
        <input name="note" defaultValue={shift?.note ?? ""} placeholder="למשל: עבודה בנמל אשדוד" className={field} />
      </label>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "שומרת…" : shift ? "שמירה" : "הוספה"}
      </button>
      {onDone && (
        <button type="button" onClick={onDone} className={secondaryButton}>
          ביטול
        </button>
      )}
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function ShiftEditToggle({ employeeId, shift, today }: { employeeId: number; shift: Shift; today: string }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <div className="flex items-center justify-end gap-4">
        <button type="button" onClick={() => setOpen(true)} className="text-sm text-petrol hover:underline">
          תיקון
        </button>
        <ConfirmDelete action={deleteShift} fields={{ shiftId: shift.id, employeeId }} question="למחוק את המשמרת?" />
      </div>
    );
  return <ShiftForm employeeId={employeeId} shift={shift} today={today} onDone={() => setOpen(false)} />;
}
