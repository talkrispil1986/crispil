"use client";

import { Icon } from "@/components/Icon";

const control = "rounded-xl border border-black/10 bg-white px-3 py-2 text-sm focus:border-petrol focus:outline-none";

// טופס GET: החיפוש נשלח ב-Enter, והבחירות ברשימות נשלחות מיד.
export function CustomerFilters(props: {
  q: string;
  type: string;
  area: string;
  archived: boolean;
  types: readonly string[];
  areas: string[];
}) {
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <form role="search" className="flex flex-wrap items-center gap-3">
      {props.archived && <input type="hidden" name="archived" value="1" />}
      <label className="relative min-w-64 flex-1">
        <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-ink/40">
          <Icon name="search" className="h-4 w-4" />
        </span>
        <input
          name="q"
          defaultValue={props.q}
          placeholder="חיפוש לפי שם, אזור, ח.פ., איש קשר, טלפון או מייל"
          aria-label="חיפוש לקוחות"
          className={`${control} w-full ps-9`}
        />
      </label>
      <select name="type" defaultValue={props.type} onChange={submit} aria-label="סוג לקוח" className={control}>
        <option value="">כל הסוגים</option>
        {props.types.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
      <select name="area" defaultValue={props.area} onChange={submit} aria-label="אזור" className={control}>
        <option value="">כל האזורים</option>
        {props.areas.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </form>
  );
}
