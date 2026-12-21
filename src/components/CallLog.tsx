"use client";

// יומן שיחות: טופס לתיעוד שיחה (מתי, איזה סוג, עם מי, סיכום) ורשימת השיחות מהחדשה לישנה.
// משמש בכרטיס לקוח (customerId) ובכרטיס ליד (leadId).
import { useActionState, useState } from "react";
import { submitWithoutReset } from "@/lib/forms";
import { deleteCall, saveCall, type FormState } from "@/app/(app)/calls/actions";

const field = "mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 focus:border-petrol focus:outline-none";
const label = "block text-sm font-semibold text-ink/80";
const primary = "rounded-full bg-petrol px-6 py-2 font-semibold text-white transition hover:bg-ink disabled:opacity-50";
const secondary =
  "rounded-full px-5 py-2 text-sm font-semibold text-petrol ring-1 ring-petrol/30 transition hover:bg-petrol/5";

type Call = {
  id: number;
  date: string;
  time: string;
  kind: string;
  summary: string;
  contactId: number | null;
  contactName: string | null;
  updatedAt: Date;
};

type Owner = { customerId?: number; leadId?: number };

const dateLabel = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

function Message({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
      {state.message}
    </p>
  );
}

function CallFields(props: {
  owner: Owner;
  call?: Call;
  today: string;
  nowTime: string;
  kinds: readonly string[];
  contacts: { id: number; name: string }[];
}) {
  const { owner, call } = props;
  return (
    <>
      {call && <input type="hidden" name="id" value={call.id} />}
      {owner.customerId && <input type="hidden" name="customerId" value={owner.customerId} />}
      {owner.leadId && <input type="hidden" name="leadId" value={owner.leadId} />}
      <div className="grid gap-4 sm:grid-cols-4">
        <label className={label}>
          תאריך השיחה
          <input name="date" type="date" required defaultValue={call?.date ?? props.today} className={field} />
        </label>
        <label className={label}>
          שעה
          <input name="time" type="time" required defaultValue={call?.time ?? props.nowTime} className={field} />
        </label>
        <label className={label}>
          סוג
          <select name="kind" defaultValue={call?.kind ?? props.kinds[0]} className={field}>
            {props.kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        {props.contacts.length > 0 && (
          <label className={label}>
            עם מי דיברת
            <select name="contactId" defaultValue={call?.contactId ?? ""} className={field}>
              <option value="">לא צוין</option>
              {props.contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className={label}>
        סיכום השיחה
        <textarea
          name="summary"
          required
          rows={4}
          defaultValue={call?.summary ?? ""}
          placeholder="על מה דיברנו, מה סוכם, מה הצעד הבא"
          className={field}
        />
      </label>
    </>
  );
}

function AddCall(props: Omit<Parameters<typeof CallFields>[0], "call">) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await saveCall(prev, fd);
    if (res?.ok) setOpen(false);
    return res;
  }, null);

  if (!open) {
    return (
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => setOpen(true)} className={secondary}>
          + תיעוד שיחה
        </button>
        <Message state={state} />
      </div>
    );
  }
  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-4 rounded-xl bg-bg p-4">
      <CallFields {...props} />
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "שומרת…" : "שמירת השיחה"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-ink/60 hover:underline">
          ביטול
        </button>
        {state && !state.ok && <Message state={state} />}
      </div>
    </form>
  );
}

function CallItem(props: Parameters<typeof CallFields>[0] & { call: Call }) {
  const { call } = props;
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await saveCall(prev, fd);
    if (res?.ok) setEditing(false);
    return res;
  }, null);

  if (editing) {
    return (
      <li className="py-4">
        <form onSubmit={submitWithoutReset(action)} className="space-y-4 rounded-xl bg-bg p-4">
          <CallFields {...props} />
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
      </li>
    );
  }

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm">
          <span className="font-semibold">{dateLabel(call.date)}</span>
          <span className="text-ink/60"> · {call.time}</span>
          <span className="ms-2 rounded-full bg-petrol/10 px-2 py-0.5 text-xs font-semibold text-petrol">{call.kind}</span>
          {call.contactName && <span className="text-ink/60"> · עם {call.contactName}</span>}
        </p>
        <div className="flex items-center gap-3 text-sm">
          <button type="button" onClick={() => setEditing(true)} className="text-petrol hover:underline">
            עריכה
          </button>
          <form
            action={deleteCall}
            onSubmit={(e) => {
              if (!confirm(`למחוק את תיעוד השיחה מ-${dateLabel(call.date)}? אי אפשר לבטל את המחיקה.`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={call.id} />
            <button type="submit" className="text-ink/50 hover:text-red-700">
              מחיקה
            </button>
          </form>
        </div>
      </div>
      <p className="mt-2 whitespace-pre-line">{call.summary}</p>
    </li>
  );
}

export function CallLog(props: {
  owner: Owner;
  calls: Call[];
  today: string;
  nowTime: string;
  kinds: readonly string[];
  contacts?: { id: number; name: string }[];
}) {
  const shared = {
    owner: props.owner,
    today: props.today,
    nowTime: props.nowTime,
    kinds: props.kinds,
    contacts: props.contacts ?? [],
  };
  return (
    <div className="space-y-4">
      <AddCall {...shared} />
      {props.calls.length === 0 ? (
        <p className="text-ink/60">עוד לא תועדו שיחות.</p>
      ) : (
        <ul className="divide-y divide-black/5">
          {props.calls.map((c) => (
            <CallItem key={`${c.id}-${new Date(c.updatedAt).getTime()}`} {...shared} call={c} />
          ))}
        </ul>
      )}
    </div>
  );
}
