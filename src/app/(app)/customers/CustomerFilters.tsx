"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

const control = "rounded-xl border border-black/10 bg-white px-3 py-2 text-sm focus:border-petrol focus:outline-none";
const toolButton =
  "inline-flex h-10 items-center gap-2 rounded-xl border border-black/10 bg-white px-3 text-sm font-semibold text-ink/80 transition hover:border-petrol hover:text-petrol";

type Option = { value: string; label: string };

// טופס GET אחד: החיפוש נשלח ב-Enter, וכל בחירה בחלוניות הסינון והמיון נשלחת מיד.
// החלוניות רק מוסתרות כשהן סגורות, כך שהבחירות נשארות בטופס בכל חיפוש.
export function CustomerFilters(props: {
  q: string;
  status: string;
  type: string;
  area: string;
  archived: boolean;
  sort: string;
  statuses: readonly string[];
  types: readonly string[];
  areas: string[];
  sorts: Option[];
  exportHref: string;
}) {
  const [panel, setPanel] = useState<null | "filter" | "sort">(null);
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  const toggle = (p: "filter" | "sort") => setPanel((cur) => (cur === p ? null : p));
  const activeFilters = [props.status, props.type, props.area, props.archived ? "1" : ""].filter(Boolean).length;

  return (
    <form role="search">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-56 flex-1">
          <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-ink/40">
            <Icon name="search" className="h-4 w-4" />
          </span>
          <input
            name="q"
            defaultValue={props.q}
            placeholder="חיפוש לקוח, חברה, טלפון..."
            aria-label="חיפוש לקוחות"
            className={`${control} h-10 w-full ps-9`}
          />
        </label>
        <button type="button" onClick={() => toggle("filter")} aria-expanded={panel === "filter"} className={toolButton}>
          <Icon name="filter" className="h-4 w-4" />
          סינון
          {activeFilters > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-petrol px-1 text-xs text-white">{activeFilters}</span>
          )}
        </button>
        <a href={props.exportHref} className={toolButton} download>
          <Icon name="download" className="h-4 w-4" />
          ייצוא
        </a>
        <button
          type="button"
          onClick={() => toggle("sort")}
          aria-expanded={panel === "sort"}
          aria-label="מיון"
          title="מיון"
          className={`${toolButton} px-2.5`}
        >
          <Icon name="sliders" className="h-4 w-4" />
        </button>
      </div>

      <div className={`${panel === "filter" ? "flex" : "hidden"} mt-3 flex-wrap items-end gap-3 rounded-xl bg-bg p-3`}>
        <Select label="סטטוס" name="status" value={props.status} onChange={submit} empty="כל הסטטוסים" options={props.statuses} />
        <Select label="סוג" name="type" value={props.type} onChange={submit} empty="כל הסוגים" options={props.types} />
        <Select label="אזור" name="area" value={props.area} onChange={submit} empty="כל האזורים" options={props.areas} />
        <label className="text-xs font-semibold text-ink/60">
          הצגה
          <select name="archived" defaultValue={props.archived ? "1" : ""} onChange={submit} className={`${control} mt-1 block`}>
            <option value="">לקוחות פעילים</option>
            <option value="1">ארכיון</option>
          </select>
        </label>
      </div>

      <div className={`${panel === "sort" ? "flex" : "hidden"} mt-3 flex-wrap items-end gap-3 rounded-xl bg-bg p-3`}>
        <label className="text-xs font-semibold text-ink/60">
          מיון לפי
          <select name="sort" defaultValue={props.sort} onChange={submit} className={`${control} mt-1 block`}>
            {props.sorts.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </form>
  );
}

function Select(props: {
  label: string;
  name: string;
  value: string;
  empty: string;
  options: readonly string[];
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  return (
    <label className="text-xs font-semibold text-ink/60">
      {props.label}
      <select name={props.name} defaultValue={props.value} onChange={props.onChange} className={`${control} mt-1 block`}>
        <option value="">{props.empty}</option>
        {props.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
