"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { field, FormMessage, label, primaryButton, secondaryButton } from "@/components/ui";
import { formatAgorot, formatRate, lineAgorot, quoteTotals } from "@/lib/money";
import { createQuote, deleteQuote, saveLines, updateQuote } from "./actions";

// React מאפס טופס אחרי שליחה דרך action, גם כשחוזרת שגיאה, וכך נמחק מה שהוקלד.
// שליחה דרך onSubmit שומרת את הערכים בטופס עד שהשמירה מצליחה (ואז הטופס נטען מחדש לפי updatedAt).
function submitWithoutReset(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}

type Option = { id: number; name: string };
type LeadOption = { id: number; fullName: string; customerId: number };

export function NewQuoteForm(props: {
  customers: Option[];
  leads: LeadOption[];
  customerId: number | null;
  leadId: number | null;
  today: string;
}) {
  const [state, action, pending] = useActionState(createQuote, null);
  const [customerId, setCustomerId] = useState(props.customerId ? String(props.customerId) : "");
  const leads = props.leads.filter((l) => String(l.customerId) === customerId);

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>
          לקוח
          <select
            name="customerId"
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className={field}
          >
            <option value="">בחרי לקוח</option>
            {props.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          ליד (לא חובה)
          <select
            name="leadId"
            key={customerId}
            defaultValue={props.leadId && leads.some((l) => l.id === props.leadId) ? props.leadId : ""}
            className={field}
          >
            <option value="">בלי ליד</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.fullName}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          תאריך ההצעה
          <input name="issuedOn" type="date" required defaultValue={props.today} className={field} />
        </label>
        <label className={label}>
          בתוקף עד (לא חובה)
          <input name="validUntil" type="date" className={field} />
        </label>
      </div>
      <label className={label}>
        הערות
        <textarea name="notes" rows={3} className={field} />
      </label>
      <p className="text-sm text-ink/60">ההצעה נפתחת כטיוטה עם מספר רץ. את השורות מוסיפים במסך הבא.</p>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "יוצרת…" : "יצירת הצעה"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

type Quote = {
  id: number;
  status: string;
  issuedOn: string;
  validUntil: string | null;
  leadId: number | null;
  notes: string | null;
};

export function QuoteDetailsForm(props: {
  quote: Quote;
  statuses: readonly string[];
  leads: { id: number; fullName: string }[];
}) {
  const { quote } = props;
  const [state, action, pending] = useActionState(updateQuote, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="id" value={quote.id} />
      <div className="grid gap-5 sm:grid-cols-4">
        <label className={label}>
          סטטוס
          <select name="status" defaultValue={quote.status} className={field}>
            {props.statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          תאריך ההצעה
          <input name="issuedOn" type="date" required defaultValue={quote.issuedOn} className={field} />
        </label>
        <label className={label}>
          בתוקף עד
          <input name="validUntil" type="date" defaultValue={quote.validUntil ?? ""} className={field} />
        </label>
        <label className={label}>
          ליד
          <select name="leadId" defaultValue={quote.leadId ?? ""} className={field}>
            <option value="">בלי ליד</option>
            {props.leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.fullName}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={label}>
        הערות
        <textarea name="notes" rows={3} defaultValue={quote.notes ?? ""} className={field} />
      </label>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "שמירה"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

type Line = { key: number; description: string; quantity: string; unit: string; unitPrice: string };
type DbLine = { description: string; quantity: string; unit: string | null; unitPrice: string };

// "2.00" → "2", "150.50" → "150.5": תצוגה נקייה בשדות.
const clean = (n: string) => String(Number(n));

export function LinesEditor(props: { quoteId: number; vatRate: string; editable: boolean; lines: DbLine[] }) {
  const [lines, setLines] = useState<Line[]>(() =>
    props.lines.map((l, i) => ({
      key: i,
      description: l.description,
      quantity: clean(l.quantity),
      unit: l.unit ?? "",
      unitPrice: clean(l.unitPrice),
    })),
  );
  const [nextKey, setNextKey] = useState(props.lines.length);
  const [state, action, pending] = useActionState(saveLines, null);
  const totals = quoteTotals(lines, props.vatRate);

  const update = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const add = () => {
    setLines((ls) => [...ls, { key: nextKey, description: "", quantity: "1", unit: "", unitPrice: "" }]);
    setNextKey((k) => k + 1);
  };
  const remove = (key: number) => setLines((ls) => ls.filter((l) => l.key !== key));

  const totalsBlock = (
    <dl className="ms-auto mt-6 w-full max-w-xs space-y-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-ink/70">סכום ביניים (לפני מע&quot;מ)</dt>
        <dd>{formatAgorot(totals.subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-ink/70">מע&quot;מ {formatRate(props.vatRate)}%</dt>
        <dd>{formatAgorot(totals.vat)}</dd>
      </div>
      <div className="flex justify-between border-t border-black/10 pt-2 text-base font-bold">
        <dt>סה&quot;כ לתשלום</dt>
        <dd>{formatAgorot(totals.total)}</dd>
      </div>
    </dl>
  );

  if (!props.editable) {
    return (
      <>
        {lines.length === 0 ? (
          <p className="text-ink/60">אין שורות בהצעה.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-black/5 text-ink/60">
                <tr>
                  <th className="py-2 pe-3 font-semibold">תיאור</th>
                  <th className="px-3 py-2 font-semibold">כמות</th>
                  <th className="px-3 py-2 font-semibold">יחידה</th>
                  <th className="px-3 py-2 font-semibold">מחיר ליחידה</th>
                  <th className="py-2 ps-3 font-semibold">סה&quot;כ לשורה</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.key} className="border-b border-black/5 last:border-0">
                    <td className="py-2 pe-3">{l.description}</td>
                    <td className="px-3 py-2">{l.quantity}</td>
                    <td className="px-3 py-2">{l.unit}</td>
                    <td className="whitespace-nowrap px-3 py-2">{formatAgorot(Math.round(Number(l.unitPrice) * 100))}</td>
                    <td className="whitespace-nowrap py-2 ps-3">{formatAgorot(lineAgorot(l))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalsBlock}
        <p className="mt-4 text-sm text-ink/50">כדי לערוך שורות, מחזירים את ההצעה לסטטוס &quot;טיוטה&quot;.</p>
      </>
    );
  }

  return (
    <form onSubmit={submitWithoutReset(action)}>
      <input type="hidden" name="id" value={props.quoteId} />
      <input
        type="hidden"
        name="lines"
        value={JSON.stringify(lines.map(({ description, quantity, unit, unitPrice }) => ({ description, quantity, unit, unitPrice })))}
      />
      {lines.length === 0 ? (
        <p className="text-ink/60">עוד אין שורות. כל המחירים לפני מע&quot;מ.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="text-ink/60">
              <tr>
                <th className="py-2 pe-2 font-semibold">תיאור</th>
                <th className="w-24 px-2 py-2 font-semibold">כמות</th>
                <th className="w-28 px-2 py-2 font-semibold">יחידה</th>
                <th className="w-32 px-2 py-2 font-semibold">מחיר ליחידה (₪)</th>
                <th className="w-32 px-2 py-2 font-semibold">סה&quot;כ לשורה</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={l.key} className="align-top">
                  <td className="py-1 pe-2">
                    <input
                      aria-label={`תיאור שורה ${i + 1}`}
                      value={l.description}
                      onChange={(e) => update(l.key, { description: e.target.value })}
                      className={field}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      aria-label={`כמות שורה ${i + 1}`}
                      inputMode="decimal"
                      dir="ltr"
                      value={l.quantity}
                      onChange={(e) => update(l.key, { quantity: e.target.value })}
                      className={`${field} text-right`}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      aria-label={`יחידה שורה ${i + 1}`}
                      placeholder="יח׳ / שעה / יום"
                      value={l.unit}
                      onChange={(e) => update(l.key, { unit: e.target.value })}
                      className={field}
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      aria-label={`מחיר ליחידה שורה ${i + 1}`}
                      inputMode="decimal"
                      dir="ltr"
                      value={l.unitPrice}
                      onChange={(e) => update(l.key, { unitPrice: e.target.value })}
                      className={`${field} text-right`}
                    />
                  </td>
                  <td className="whitespace-nowrap px-2 py-3">{formatAgorot(lineAgorot(l))}</td>
                  <td className="py-3 text-center">
                    <button
                      type="button"
                      onClick={() => remove(l.key)}
                      aria-label={`הסרת שורה ${i + 1}`}
                      className="text-ink/40 hover:text-red-700"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" onClick={add} className={`${secondaryButton} mt-4`}>
        + שורה
      </button>
      {totalsBlock}
      <div className="mt-6 flex items-center gap-4">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "שומרת…" : "שמירת השורות"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function DeleteQuoteButton({ id, number }: { id: number; number: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-sm text-ink/50 hover:text-red-700">
        מחיקת הטיוטה
      </button>
    );
  }
  return (
    <form action={deleteQuote} className="flex items-center gap-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <span className="text-red-700">למחוק את טיוטה {number}? אי אפשר לשחזר.</span>
      <button type="submit" className="font-semibold text-red-700 hover:underline">
        כן, למחוק
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-ink/60 hover:underline">
        לא
      </button>
    </form>
  );
}
