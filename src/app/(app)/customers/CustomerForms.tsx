"use client";

import { useActionState, useState, useTransition } from "react";
import { field, FormMessage, label, primaryButton, secondaryButton } from "@/components/ui";
import { formatPhone } from "@/lib/format";
import { submitWithoutReset } from "@/lib/forms";
import {
  addContact,
  createCustomer,
  deleteContact,
  setCustomerActive,
  updateAccounting,
  updateContact,
  updateCustomer,
  updateNextAction,
} from "./actions";

type Customer = {
  id: number;
  name: string;
  type: string | null;
  area: string | null;
  address: string | null;
  taxId: string | null;
  source: string | null;
  archived: boolean;
  notes: string | null;
};
type Lists = { types: readonly string[]; sources: readonly string[] };
type Contact = { id: number; firstName: string | null; lastName: string | null; name: string; role: string | null; phone: string | null; email: string | null };

function CustomerFields({ customer, types, sources }: { customer?: Customer } & Lists) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-3">
        <label className={label}>
          שם הלקוח
          <input name="name" required defaultValue={customer?.name} className={field} />
        </label>
        <label className={label}>
          סוג
          <select name="type" defaultValue={customer?.type ?? ""} className={field}>
            <option value="">לא צוין</option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          עיר או אזור
          <input name="area" defaultValue={customer?.area ?? ""} className={field} />
        </label>
        <label className={label}>
          כתובת
          <input name="address" defaultValue={customer?.address ?? ""} className={field} />
        </label>
        <label className={label}>
          ח.פ. / עוסק מורשה
          <input
            name="taxId"
            inputMode="numeric"
            dir="ltr"
            defaultValue={customer?.taxId ?? ""}
            className={`${field} text-right`}
          />
        </label>
        <label className={label}>
          איך הגיע אלינו
          <select name="source" defaultValue={customer?.source ?? ""} className={field}>
            <option value="">לא צוין</option>
            {sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <label className={label}>
        הערות
        <textarea name="notes" rows={4} defaultValue={customer?.notes ?? ""} className={field} />
      </label>
    </>
  );
}

function ContactFields({ contact }: { contact?: Contact }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
      <label className={label}>
        שם פרטי
        <input name="contactFirstName" defaultValue={contact ? (contact.firstName ?? contact.name) : ""} className={field} />
      </label>
      <label className={label}>
        שם משפחה
        <input name="contactLastName" defaultValue={contact?.lastName ?? ""} className={field} />
      </label>
      <label className={label}>
        תפקיד
        <input name="role" defaultValue={contact?.role ?? ""} className={field} />
      </label>
      <label className={label}>
        טלפון
        <input name="phone" type="tel" dir="ltr" defaultValue={contact?.phone ?? ""} className={`${field} text-right`} />
      </label>
      <label className={label}>
        מייל
        <input name="email" type="email" dir="ltr" defaultValue={contact?.email ?? ""} className={`${field} text-right`} />
      </label>
    </div>
  );
}

export function NewCustomerForm(lists: Lists) {
  const [state, action, pending] = useActionState(createCustomer, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-6">
      <CustomerFields {...lists} />
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-petrol">איש קשר ראשון (לא חובה)</legend>
        <ContactFields />
      </fieldset>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "יצירת לקוח"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EditCustomerForm({ customer, ...lists }: { customer: Customer } & Lists) {
  const [state, action, pending] = useActionState(updateCustomer, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="id" value={customer.id} />
      <CustomerFields customer={customer} {...lists} />
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "שמירה"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

// הפעולה הבאה, בשורה אחת מעל לשוניות הכרטיס.
export function NextActionForm(props: { id: number; nextAction: string | null; nextActionOn: string | null }) {
  const [state, action, pending] = useActionState(updateNextAction, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={props.id} />
      <span className="text-sm font-semibold text-ink/70">פעולה הבאה</span>
      <input
        name="nextAction"
        maxLength={120}
        defaultValue={props.nextAction ?? ""}
        placeholder="למשל: שיחת מעקב על ההצעה"
        aria-label="מה עושים"
        className="h-9 min-w-56 flex-1 rounded-lg border border-black/10 bg-white px-3 text-sm focus:border-petrol focus:outline-none"
      />
      <input
        type="date"
        name="nextActionOn"
        defaultValue={props.nextActionOn ?? ""}
        aria-label="עד מתי"
        className="h-9 rounded-lg border border-black/10 bg-white px-3 text-sm focus:border-petrol focus:outline-none"
      />
      <button type="submit" disabled={pending} className="h-9 rounded-lg px-4 text-sm font-semibold text-petrol ring-1 ring-petrol/30 hover:bg-petrol/5 disabled:opacity-50">
        {pending ? "שומרת…" : "שמירה"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

// מתג "לקוח פעיל". כיבוי מעביר לארכיון: הלקוח יורד מהרשימה הרגילה וכל ההיסטוריה נשמרת.
export function ActiveToggle({ id, active }: { id: number; active: boolean }) {
  const [on, setOn] = useState(active);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="לקוח פעיל"
      disabled={pending}
      title={on ? "כיבוי יעביר את הלקוח לארכיון" : "הלקוח בארכיון. הדלקה תחזיר אותו לרשימה"}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(() => setCustomerActive(id, next));
      }}
      className="inline-flex items-center gap-2 text-sm font-semibold text-ink/80 disabled:opacity-60"
    >
      <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-emerald-500" : "bg-black/20"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "start-[22px]" : "start-0.5"}`} />
      </span>
      {on ? "לקוח פעיל" : "בארכיון"}
    </button>
  );
}

export function AccountingForm(props: { id: number; accountingRef: string | null; openingBalance: string | null }) {
  const [state, action, pending] = useActionState(updateAccounting, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="id" value={props.id} />
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>
          מספר בהנהלת חשבונות
          <input name="accountingRef" dir="ltr" defaultValue={props.accountingRef ?? ""} className={`${field} text-right`} />
        </label>
        <label className={label}>
          יתרת לקוח (₪)
          <input
            name="openingBalance"
            inputMode="decimal"
            dir="ltr"
            defaultValue={props.openingBalance ?? ""}
            className={`${field} text-right`}
          />
          <span className="mt-1 block text-xs font-normal text-ink/50">היתרה הפתוחה מהמערכת הקודמת. תתעדכן אוטומטית כשייבנה מודול החיובים.</span>
        </label>
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "שמירה"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function AddContactForm({ customerId }: { customerId: number }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Parameters<typeof addContact>[0], fd: FormData) => {
    const res = await addContact(prev, fd);
    if (res?.ok) setOpen(false);
    return res;
  }, null);

  if (!open) {
    return (
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
          + איש קשר
        </button>
        <FormMessage state={state} />
      </div>
    );
  }
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4 rounded-xl bg-bg p-4">
      <input type="hidden" name="customerId" value={customerId} />
      <ContactFields />
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "הוספה"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-ink/60 hover:underline">
          ביטול
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function ContactRow({ customerId, contact }: { customerId: number; contact: Contact }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Parameters<typeof updateContact>[0], fd: FormData) => {
    const res = await updateContact(prev, fd);
    if (res?.ok) setEditing(false);
    return res;
  }, null);

  if (editing) {
    return (
      <li className="py-4">
        <form onSubmit={submitWithoutReset(action)} className="space-y-4">
          <input type="hidden" name="customerId" value={customerId} />
          <input type="hidden" name="contactId" value={contact.id} />
          <ContactFields contact={contact} />
          <div className="flex items-center gap-4">
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "שומרת…" : "שמירה"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="text-sm text-ink/60 hover:underline">
              ביטול
            </button>
            <FormMessage state={state} />
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div>
        <p className="font-semibold">
          {contact.name}
          {contact.role && <span className="font-normal text-ink/60"> · {contact.role}</span>}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-5 text-sm">
          {contact.phone && (
            <a href={`tel:${contact.phone}`} dir="ltr" className="text-petrol hover:underline">
              {formatPhone(contact.phone)}
            </a>
          )}
          {contact.email && (
            <a href={`mailto:${contact.email}`} dir="ltr" className="text-petrol hover:underline">
              {contact.email}
            </a>
          )}
        </p>
      </div>
      <div className="flex items-center gap-3 text-sm">
        {confirming ? (
          <form action={deleteContact} className="flex items-center gap-3">
            <input type="hidden" name="customerId" value={customerId} />
            <input type="hidden" name="contactId" value={contact.id} />
            <span className="text-red-700">למחוק את {contact.name}?</span>
            <button type="submit" className="font-semibold text-red-700 hover:underline">
              כן, למחוק
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="text-ink/60 hover:underline">
              לא
            </button>
          </form>
        ) : (
          <>
            <button type="button" onClick={() => setEditing(true)} className="text-petrol hover:underline">
              עריכה
            </button>
            <button type="button" onClick={() => setConfirming(true)} className="text-ink/50 hover:text-red-700">
              מחיקה
            </button>
          </>
        )}
      </div>
    </li>
  );
}
