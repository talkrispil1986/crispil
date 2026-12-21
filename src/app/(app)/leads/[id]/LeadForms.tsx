"use client";

import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/forms";
import { convertLead, deleteLead, updateLead, updateLeadDetails, type FormState } from "../actions";

const field = "mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 focus:border-petrol focus:outline-none";
const label = "block text-sm font-semibold text-ink/80";
const primary =
  "rounded-full bg-petrol px-6 py-2 font-semibold text-white transition hover:bg-ink disabled:opacity-50";

function Message({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
      {state.message}
    </p>
  );
}

export function EditLeadForm(props: {
  id: number;
  status: string;
  statuses: readonly string[];
  serviceId: number | null;
  services: { id: number; name: string }[];
  nextFollowUp: string | null;
  callSummary: string | null;
}) {
  const [state, action, pending] = useActionState(updateLead, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="id" value={props.id} />
      <div className="grid gap-5 sm:grid-cols-3">
        <label className={label}>
          סטטוס
          <select name="status" defaultValue={props.status} className={field}>
            {props.statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          שירות
          <select name="serviceId" defaultValue={props.serviceId ?? ""} className={field}>
            <option value="">לא ידוע</option>
            {props.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          מעקב הבא
          <input type="date" name="nextFollowUp" defaultValue={props.nextFollowUp ?? ""} className={field} />
        </label>
      </div>
      <label className={label}>
        סיכום שיחה
        <textarea
          name="callSummary"
          rows={6}
          defaultValue={props.callSummary ?? ""}
          placeholder="מה סוכם, מה הלקוח צריך, מה הצעד הבא"
          className={field}
        />
      </label>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "שומרת…" : "שמירה"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function ConvertLeadForm(props: { id: number; fullName: string; customerTypes: readonly string[] }) {
  // הצעה בלבד: המילה הראשונה כשם פרטי, השאר כשם משפחה. אפשר לתקן לפני ההמרה.
  const [firstName, ...rest] = props.fullName.trim().split(/\s+/);
  const lastName = rest.join(" ");
  const [state, action, pending] = useActionState(convertLead, null);
  if (state?.ok) return <Message state={state} />;
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="id" value={props.id} />
      <div className="grid gap-5 sm:grid-cols-3">
        <label className={label}>
          שם הלקוח
          <input name="customerName" required defaultValue={props.fullName} className={field} />
        </label>
        <label className={label}>
          סוג
          <select name="customerType" defaultValue="" className={field}>
            <option value="">לא צוין</option>
            {props.customerTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          עיר או אזור
          <input name="area" className={field} />
        </label>
        <label className={label}>
          איש קשר: שם פרטי
          <input name="contactFirstName" defaultValue={firstName} className={field} />
        </label>
        <label className={label}>
          איש קשר: שם משפחה
          <input name="contactLastName" defaultValue={lastName} className={field} />
        </label>
        <label className={label}>
          תפקיד
          <input name="contactRole" className={field} />
        </label>
      </div>
      <p className="text-sm text-ink/60">
        הטלפון והמייל של הליד עוברים לאיש הקשר. אם הלקוח הוא חברה, כתבי את שם החברה בשם הלקוח.
      </p>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "יוצרת…" : "יצירת לקוח"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function DeleteLeadButton({ id, name, converted }: { id: number; name: string; converted: boolean }) {
  const question = converted
    ? `למחוק את הליד של ${name}? הלקוח שנוצר ממנו יישאר במערכת. אי אפשר לבטל את המחיקה.`
    : `למחוק את הליד של ${name}? אי אפשר לבטל את המחיקה.`;
  return (
    <form
      action={deleteLead}
      onSubmit={(e) => {
        if (!confirm(question)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="text-sm text-red-700 hover:underline">
        מחיקת הליד
      </button>
    </form>
  );
}

// פרטי הליד: תצוגה (children מהשרת) או טופס עריכה, לפי לחיצה על "עריכת פרטים".
export function LeadDetails(props: {
  id: number;
  fullName: string;
  phone: string | null;
  email: string | null;
  message: string | null;
  children: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await updateLeadDetails(prev, fd);
    if (res?.ok) setEditing(false);
    return res;
  }, null);

  return (
    <section className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-petrol">פרטי הליד</h2>
        {!editing && (
          <div className="flex items-center gap-3">
            {state?.ok && <Message state={state} />}
            <button type="button" onClick={() => setEditing(true)} className="text-sm font-semibold text-petrol hover:underline">
              עריכת פרטים
            </button>
          </div>
        )}
      </div>
      {editing ? (
        <form onSubmit={submitWithoutReset(action)} className="space-y-5">
          <input type="hidden" name="id" value={props.id} />
          <div className="grid gap-5 sm:grid-cols-3">
            <label className={label}>
              שם מלא
              <input name="fullName" required defaultValue={props.fullName} className={field} />
            </label>
            <label className={label}>
              טלפון
              <input name="phone" type="tel" dir="ltr" defaultValue={props.phone ?? ""} className={`${field} text-right`} />
            </label>
            <label className={label}>
              מייל
              <input name="email" type="email" dir="ltr" defaultValue={props.email ?? ""} className={`${field} text-right`} />
            </label>
          </div>
          <label className={label}>
            הודעה מהטופס
            <textarea name="message" rows={3} defaultValue={props.message ?? ""} className={field} />
          </label>
          <div className="flex items-center gap-4">
            <button type="submit" disabled={pending} className={primary}>
              {pending ? "שומרת…" : "שמירה"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="text-sm text-ink/60 hover:underline">
              ביטול
            </button>
            {state && !state.ok && <Message state={state} />}
          </div>
        </form>
      ) : (
        props.children
      )}
    </section>
  );
}
