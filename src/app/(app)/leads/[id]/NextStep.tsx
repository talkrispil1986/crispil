// "הצעד הבא": מה עושים עכשיו עם הליד, לפי הסטטוס שלו. כפתור ראשי אחד, יצירת קשר בלחיצה, וקביעת מעקב מהירה.
import Link from "next/link";
import { LEAD_STATUSES } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { setLeadFollowUp, setLeadStatus } from "../actions";

const primary =
  "inline-flex items-center rounded-full bg-petrol px-5 py-2.5 font-semibold text-white transition hover:bg-ink";
const ghost =
  "inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-petrol ring-1 ring-petrol/30 transition hover:ring-petrol";
const chip = "rounded-full bg-bg px-3 py-1.5 text-sm ring-1 ring-black/10 transition hover:ring-petrol";

const STEPS = ["חדש", "נוצר קשר", "הצעה נשלחה", "נסגר"] as const;

type Props = {
  id: number;
  status: (typeof LEAD_STATUSES)[number];
  fullName: string;
  phone: string | null;
  email: string | null;
  customerId: number | null;
  nextFollowUp: string | null;
};

function StatusButton({ id, status, children, className }: { id: number; status: string; children: React.ReactNode; className: string }) {
  return (
    <form action={setLeadStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  );
}

function plan(p: Props): { hint: string; action: React.ReactNode } {
  switch (p.status) {
    case "חדש":
      return {
        hint: "ליד חדש. מתקשרים אליו, ואחרי השיחה מסמנים שנוצר קשר וכותבים סיכום למטה.",
        action: (
          <StatusButton id={p.id} status="נוצר קשר" className={primary}>
            ✓ דיברתי איתו: נוצר קשר
          </StatusButton>
        ),
      };
    case "נוצר קשר":
      return p.customerId
        ? {
            hint: "יש קשר והליד כבר לקוח. השלב הבא: הצעת מחיר.",
            action: (
              <Link href={`/quotes/new?customer=${p.customerId}&lead=${p.id}`} className={primary}>
                + הכנת הצעת מחיר
              </Link>
            ),
          }
        : {
            hint: "יש קשר. כדי להכין הצעת מחיר, קודם ממירים את הליד ללקוח.",
            action: (
              <a href="#convert" className={primary}>
                המרה ללקוח
              </a>
            ),
          };
    case "הצעה נשלחה":
      return {
        hint: "ההצעה אצל הלקוח. קובעים מעקב, וכשהוא מאשר מסמנים סגירה.",
        action: (
          <StatusButton id={p.id} status="נסגר" className={primary}>
            ✓ הלקוח אישר: נסגר
          </StatusButton>
        ),
      };
    case "נסגר":
      return {
        hint: "הליד נסגר. ההמשך מתנהל בכרטיס הלקוח.",
        action: p.customerId ? (
          <Link href={`/customers/${p.customerId}`} className={primary}>
            לכרטיס הלקוח
          </Link>
        ) : (
          <a href="#convert" className={primary}>
            המרה ללקוח
          </a>
        ),
      };
    case "לא רלוונטי":
      return {
        hint: "הליד סומן כלא רלוונטי.",
        action: (
          <StatusButton id={p.id} status="חדש" className={ghost}>
            החזרה לטיפול
          </StatusButton>
        ),
      };
  }
}

export function NextStep(p: Props) {
  const { hint, action } = plan(p);
  const stepIndex = STEPS.indexOf(p.status as (typeof STEPS)[number]);
  const open = p.status !== "נסגר" && p.status !== "לא רלוונטי";
  const firstName = p.fullName.trim().split(/\s+/)[0];
  const wa = p.phone ? `https://wa.me/972${p.phone.replace(/\D/g, "").replace(/^0/, "")}?text=${encodeURIComponent(`היי ${firstName},`)}` : null;

  return (
    <section className="rounded-2xl bg-white p-6 ring-2 ring-petrol/20">
      <h2 className="text-lg font-semibold text-petrol">הצעד הבא</h2>

      {/* התקדמות הליד */}
      <ol className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        {STEPS.map((s, i) => {
          const done = stepIndex > i;
          const current = stepIndex === i;
          return (
            <li key={s} className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 ${
                  current ? "bg-petrol font-semibold text-white" : done ? "bg-petrol/10 text-petrol" : "bg-black/5 text-ink/50"
                }`}
              >
                {done ? "✓ " : ""}
                {s}
              </span>
              {i < STEPS.length - 1 && <span className="text-ink/30">←</span>}
            </li>
          );
        })}
      </ol>

      <p className="mt-4 text-ink/80">{hint}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {action}
        {p.phone && (
          <a href={`tel:${p.phone}`} className={ghost}>
            חיוג
          </a>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className={ghost}>
            וואטסאפ
          </a>
        )}
        {p.email && (
          <a href={`mailto:${p.email}`} className={ghost}>
            מייל
          </a>
        )}
        {p.status === "נוצר קשר" && (
          <StatusButton id={p.id} status="הצעה נשלחה" className={ghost}>
            שלחתי הצעה
          </StatusButton>
        )}
      </div>

      {open && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-black/5 pt-4 text-sm">
          <span className="text-ink/60">
            מעקב הבא: {p.nextFollowUp ? <strong className="text-ink">{formatDate(p.nextFollowUp)}</strong> : "לא נקבע"}.
            לקבוע ל:
          </span>
          {[
            ["מחר", 1],
            ["עוד 3 ימים", 3],
            ["עוד שבוע", 7],
          ].map(([label, days]) => (
            <form key={label} action={setLeadFollowUp}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="days" value={days} />
              <button type="submit" className={chip}>
                {label}
              </button>
            </form>
          ))}
          <span className="ms-auto">
            <StatusButton id={p.id} status="לא רלוונטי" className="text-sm text-ink/50 hover:text-red-700">
              סימון כלא רלוונטי
            </StatusButton>
          </span>
        </div>
      )}
    </section>
  );
}
