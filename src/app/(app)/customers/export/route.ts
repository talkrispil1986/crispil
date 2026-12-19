import type { NextRequest } from "next/server";
import { requireUser } from "@/auth";
import {
  exportCustomers,
  isCustomerSort,
  isCustomerType,
  isStatusFilter,
  type CustomerFilters,
} from "@/lib/customers";
import { formatDate, formatDateTime, todayInIsrael } from "@/lib/format";

// ייצוא הרשימה (עם הסינון שעל המסך) לקובץ CSV שנפתח באקסל בעברית.
export async function GET(req: NextRequest) {
  if (!(await requireUser())) return new Response("Unauthorized", { status: 401 });
  const sp = req.nextUrl.searchParams;
  const get = (k: string) => sp.get(k)?.trim() ?? "";
  const today = todayInIsrael();

  const f: CustomerFilters = {
    q: get("q") || undefined,
    type: isCustomerType(get("type")) ? (get("type") as CustomerFilters["type"]) : undefined,
    area: get("area") || undefined,
    archived: get("archived") === "1",
    status: isStatusFilter(get("status")) ? (get("status") as CustomerFilters["status"]) : undefined,
    sort: isCustomerSort(get("sort")) ? (get("sort") as CustomerFilters["sort"]) : undefined,
  };
  const rows = await exportCustomers(f, today);

  const header = [
    "שם הלקוח", "סוג", "סטטוס", "תחום שירות", "אזור", "כתובת", "ח.פ.", "מקור",
    "איש קשר", "טלפון", "מייל", "פעולה הבאה", "תאריך פעולה", "פעילות אחרונה",
  ];
  const lines = rows.map((r) => [
    r.name, r.type, r.status, r.service, r.area, r.address, r.taxId, r.source,
    r.mainContact, r.mainPhone, r.mainEmail, r.nextAction,
    r.nextActionOn ? formatDate(r.nextActionOn) : "", formatDateTime(r.lastActivity),
  ]);
  const csv = "\uFEFF" + [header, ...lines].map((row) => row.map(cell).join(",")).join("\r\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="crispil-customers-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

// מרכאות סביב כל תא, ותא שמתחיל בתו של נוסחה מקבל גרש, כדי שאקסל לא יריץ אותו.
function cell(v: string | null | undefined) {
  let s = v ?? "";
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
