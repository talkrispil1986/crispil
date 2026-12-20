"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { field, FormMessage, label, primaryButton, secondaryButton } from "@/components/ui";
import { Icon } from "@/components/Icon";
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
  firstName: string | null;
  lastName: string | null;
  role: string | null;
  employmentType: string | null;
  idNumber: string | null;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  street: string | null;
  houseNumber: string | null;
  city: string | null;
  zip: string | null;
  startDate: string | null;
  endDate: string | null;
  emergencyFirstName: string | null;
  emergencyLastName: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  notes: string | null;
};

function EmployeeFields({ e, types, roles }: { e?: Employee; types: readonly string[]; roles: readonly string[] }) {
  const current = e?.role?.split(", ") ?? [];
  const ltr = `${field} text-right`;
  return (
    <>
      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-semibold text-petrol">פרטים אישיים</legend>
        <label className={label}>
          שם פרטי
          <input name="firstName" required defaultValue={e?.firstName ?? ""} className={field} />
        </label>
        <label className={label}>
          שם משפחה
          <input name="lastName" required defaultValue={e?.lastName ?? ""} className={field} />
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
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-6">
        <legend className="mb-3 text-sm font-semibold text-petrol">כתובת</legend>
        <label className={`${label} sm:col-span-2`}>
          רחוב
          <input name="street" defaultValue={e?.street ?? ""} className={field} />
        </label>
        <label className={label}>
          מספר
          <input name="houseNumber" defaultValue={e?.houseNumber ?? ""} className={field} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          עיר
          <input name="city" defaultValue={e?.city ?? ""} className={field} />
        </label>
        <label className={label}>
          מיקוד
          <input name="zip" inputMode="numeric" dir="ltr" defaultValue={e?.zip ?? ""} className={ltr} />
        </label>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-4">
        <legend className="mb-3 text-sm font-semibold text-petrol">העסקה</legend>
        <div className="sm:col-span-4">
          <p className={label}>תפקיד</p>
          <p className="text-xs text-ink/50">אפשר לסמן כמה</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {roles.map((r) => (
              <label key={r} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="roles"
                  value={r}
                  defaultChecked={current.includes(r)}
                  className="peer sr-only"
                />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink/70 ring-1 ring-black/15 transition peer-checked:bg-petrol peer-checked:text-white peer-checked:ring-petrol peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-petrol hover:ring-petrol/50">
                  {r}
                </span>
              </label>
            ))}
          </div>
        </div>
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
          שם פרטי
          <input name="emergencyFirstName" defaultValue={e?.emergencyFirstName ?? ""} className={field} />
        </label>
        <label className={label}>
          שם משפחה
          <input name="emergencyLastName" defaultValue={e?.emergencyLastName ?? ""} className={field} />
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

const MAX_FILE = 4 * 1024 * 1024;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

// בודק קובץ לפני השליחה, כדי לא ליצור עובד ואז להיכשל באמצע.
function fileProblem(f: File | undefined) {
  if (!f) return null;
  if (f.size > MAX_FILE) return `"${f.name}" גדול מ-4MB.`;
  if (!OK_TYPES.includes(f.type)) return `"${f.name}": אפשר PDF או תמונה (JPG, PNG, WEBP, HEIC).`;
  return null;
}

// אוסף את שדות השורה (עם הקידומת c_ או d_) ל-FormData נפרד.
function rowData(row: Element, prefix: string, employeeId: number) {
  const fd = new FormData();
  fd.set("employeeId", String(employeeId));
  row.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((el) => {
    if (!el.name.startsWith(prefix)) return;
    const name = el.name.slice(prefix.length);
    if (el instanceof HTMLInputElement && el.type === "file") {
      if (el.files?.[0]) fd.set(name, el.files[0]);
    } else fd.set(name, el.value);
  });
  return fd;
}

// כפתור X בפינת השורה: מבטל שורה שנוספה בטעות.
function RemoveRowButton({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`ביטול ה${what}`}
      title={`ביטול ה${what}`}
      className="absolute end-2 top-2 grid h-8 w-8 place-items-center rounded-full text-ink/50 transition hover:bg-red-50 hover:text-red-700"
    >
      <Icon name="close" className="h-4 w-4" />
    </button>
  );
}

function NewCertRow({ types, onRemove }: { types: readonly string[]; onRemove: () => void }) {
  const [type, setType] = useState("");
  return (
    <div data-cert-row className="relative grid gap-4 rounded-xl bg-bg p-4 pe-12 sm:grid-cols-6">
      <RemoveRowButton onClick={onRemove} what="תעודה" />
      <label className={`${label} sm:col-span-2`}>
        סוג התעודה
        <select name="c_type" required value={type} onChange={(e) => setType(e.target.value)} className={field}>
          <option value="" disabled>
            בחירה…
          </option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className={`${label} sm:col-span-2`}>
        {type === "אחר" ? "שם התעודה" : "פירוט (לא חובה)"}
        <input name="c_name" required={type === "אחר"} className={field} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        מספר תעודה
        <input name="c_number" dir="ltr" className={`${field} text-right`} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        תאריך הנפקה
        <input name="c_issuedOn" type="date" className={field} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        בתוקף עד
        <input name="c_expiresOn" type="date" className={field} />
        <span className="mt-1 block text-xs font-normal text-ink/50">ריק = תעודה בלי תפוגה</span>
      </label>
      <label className={`${label} sm:col-span-2`}>
        צילום התעודה
        <input name="c_file" type="file" accept={FILE_ACCEPT} className={`${field} text-sm`} />
      </label>
    </div>
  );
}

function NewDocRow({ onRemove }: { onRemove: () => void }) {
  return (
    <div data-doc-row className="relative flex flex-wrap items-end gap-3 rounded-xl bg-bg p-4 pe-12">
      <RemoveRowButton onClick={onRemove} what="מסמך" />
      <label className={`${label} min-w-56 flex-1`}>
        שם המסמך
        <input name="d_title" placeholder="למשל: חוזה העסקה, צילום ת.ז., טופס 101" className={field} />
      </label>
      <label className={`${label} min-w-56 flex-1`}>
        קובץ
        <input name="d_file" type="file" required accept={FILE_ACCEPT} className={`${field} text-sm`} />
      </label>
    </div>
  );
}

export function NewEmployeeForm({ types, certTypes, roles }: { types: readonly string[]; certTypes: readonly string[]; roles: readonly string[] }) {
  const router = useRouter();
  const nextKey = useRef(1);
  const [certs, setCerts] = useState<number[]>([]);
  const [docs, setDocs] = useState<number[]>([]);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const add = (set: typeof setCerts) => set((rows) => [...rows, nextKey.current++]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const certRows = [...form.querySelectorAll("[data-cert-row]")];
    const docRows = [...form.querySelectorAll("[data-doc-row]")];
    const files = [...form.querySelectorAll<HTMLInputElement>('input[type="file"]')].map((i) => i.files?.[0]);
    const problem = files.map(fileProblem).find(Boolean);
    if (problem) return setStatus({ ok: false, message: problem });

    const main = new FormData();
    for (const [k, v] of new FormData(form)) if (!k.startsWith("c_") && !k.startsWith("d_")) main.append(k, v);

    start(async () => {
      setStatus({ ok: true, message: "שומרת את העובד…" });
      const res = await createEmployee(main);
      if ("error" in res) return setStatus({ ok: false, message: res.error });
      let failed = 0;
      const total = certRows.length + docRows.length;
      let done = 0;
      for (const row of certRows) {
        setStatus({ ok: true, message: `מעלה ${++done} מתוך ${total}…` });
        const r = await saveCert(null, rowData(row, "c_", res.id)).catch(() => null);
        if (!r?.ok) failed++;
      }
      for (const row of docRows) {
        setStatus({ ok: true, message: `מעלה ${++done} מתוך ${total}…` });
        const r = await uploadFile(null, rowData(row, "d_", res.id)).catch(() => null);
        if (!r?.ok) failed++;
      }
      router.push(failed ? `/team/${res.id}?tab=certs&failed=${failed}` : `/team/${res.id}${certRows.length ? "?tab=certs" : ""}`);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <EmployeeFields types={types} roles={roles} />

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-semibold text-petrol">תעודות</legend>
        <p className="text-sm text-ink/55">לתעודה עם תוקף ממלאים ״בתוקף עד״, והיא תיכנס לבקרת החידושים 60 יום לפני התפוגה.</p>
        {certs.map((k) => (
          <NewCertRow key={k} types={certTypes} onRemove={() => setCerts((r) => r.filter((x) => x !== k))} />
        ))}
        <button type="button" onClick={() => add(setCerts)} className={secondaryButton}>
          + הוספת תעודה
        </button>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-semibold text-petrol">מסמכים</legend>
        {docs.map((k) => (
          <NewDocRow key={k} onRemove={() => setDocs((r) => r.filter((x) => x !== k))} />
        ))}
        <button type="button" onClick={() => add(setDocs)} className={secondaryButton}>
          + הוספת מסמך
        </button>
        <p className="text-xs text-ink/50">PDF או תמונה, עד 4MB לקובץ.</p>
      </fieldset>

      <div className="flex items-center gap-4 border-t border-black/10 pt-6">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "יצירת עובד"}
        </button>
        <FormMessage state={status} />
      </div>
    </form>
  );
}

export function EditEmployeeForm({ employee, types, roles }: { employee: Employee; types: readonly string[]; roles: readonly string[] }) {
  const [state, action, pending] = useActionState(updateEmployee, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-8">
      <input type="hidden" name="id" value={employee.id} />
      <EmployeeFields e={employee} types={types} roles={roles} />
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
