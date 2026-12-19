import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/format";
import { formatAgorot } from "@/lib/money";

type Row = {
  id: number;
  number: string;
  issuedOn: string;
  validUntil: string | null;
  status: string;
  customerId: number;
  customerName: string;
  subtotal: number;
  total: number;
};

// טבלת הצעות משותפת לרשימת ההצעות ולכרטיס הלקוח.
export function QuotesTable({ rows, showCustomer = false }: { rows: Row[]; showCustomer?: boolean }) {
  return (
    <table className="w-full text-right text-sm">
      <thead className="border-b border-black/5 text-ink/60">
        <tr>
          <th className="px-5 py-3 font-semibold">מספר</th>
          {showCustomer && <th className="px-5 py-3 font-semibold">לקוח</th>}
          <th className="px-5 py-3 font-semibold">תאריך</th>
          <th className="px-5 py-3 font-semibold">בתוקף עד</th>
          <th className="px-5 py-3 font-semibold">לפני מע&quot;מ</th>
          <th className="px-5 py-3 font-semibold">כולל מע&quot;מ</th>
          <th className="px-5 py-3 font-semibold">סטטוס</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-black/5 last:border-0 hover:bg-bg">
            <td className="px-5 py-3">
              <Link href={`/quotes/${r.id}`} className="font-semibold text-petrol hover:underline">
                {r.number}
              </Link>
            </td>
            {showCustomer && (
              <td className="px-5 py-3">
                <Link href={`/customers/${r.customerId}`} className="hover:underline">
                  {r.customerName}
                </Link>
              </td>
            )}
            <td className="whitespace-nowrap px-5 py-3 text-ink/70">{formatDate(r.issuedOn)}</td>
            <td className="whitespace-nowrap px-5 py-3 text-ink/70">{formatDate(r.validUntil)}</td>
            <td className="whitespace-nowrap px-5 py-3">{formatAgorot(r.subtotal)}</td>
            <td className="whitespace-nowrap px-5 py-3 font-semibold">{formatAgorot(r.total)}</td>
            <td className="px-5 py-3">
              <StatusBadge status={r.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
