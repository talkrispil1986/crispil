import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/auth";
import { CALL_KINDS, CUSTOMER_TYPES, LEAD_STATUSES } from "@/db/schema";
import { CallLog } from "@/components/CallLog";
import { listCalls } from "@/lib/calls";
import { StatusBadge } from "@/components/StatusBadge";
import { secondaryButton } from "@/components/ui";
import { formatDateTime, formatPhone } from "@/lib/format";
import { getLead, listServices, relatedLeads } from "@/lib/leads";
import { ConvertLeadForm, DeleteLeadButton, EditLeadForm, LeadDetails } from "./LeadForms";
import { NextStep } from "./NextStep";

export default function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/leads" className="text-sm text-petrol hover:underline">
        → חזרה ללידים
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink/60">טוען…</p>}>
        <Lead params={params} />
      </Suspense>
    </>
  );
}

const card = "rounded-2xl bg-white p-6 ring-1 ring-black/5";

async function Lead({ params }: { params: Promise<{ id: string }> }) {
  if (!(await requireUser())) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [row, services] = await Promise.all([getLead(id), listServices()]);
  if (!row) notFound();
  const { lead } = row;
  const [related, callData] = await Promise.all([relatedLeads(lead), listCalls({ leadId: lead.id })]);
  const original = related.find(
    (r) => r.receivedAt < lead.receivedAt || (r.receivedAt.getTime() === lead.receivedAt.getTime() && r.id < lead.id),
  );

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{lead.fullName}</h1>
        <StatusBadge status={lead.status} />
        {original && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">ליד כפול</span>
        )}
        <div className="ms-auto">
          <DeleteLeadButton id={lead.id} name={lead.fullName} converted={!!lead.customerId} />
        </div>
      </div>

      {related.length > 0 && (
        <section className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
          <p className="font-semibold text-amber-900">
            {original
              ? "ליד כפול: האדם הזה כבר פנה בעבר, עם אותו טלפון או מייל."
              : "לאדם הזה יש עוד פניות, עם אותו טלפון או מייל."}
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {related.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/leads/${r.id}`} className="font-semibold text-petrol hover:underline">
                  {r.fullName}
                </Link>
                <span className="text-ink/60">{formatDateTime(r.receivedAt)}</span>
                <StatusBadge status={r.status} />
                {r.id === original?.id && <span className="text-amber-800">· הפנייה המקורית</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <NextStep
        id={lead.id}
        status={lead.status}
        fullName={lead.fullName}
        phone={lead.phone}
        email={lead.email}
        customerId={lead.customerId}
        nextFollowUp={lead.nextFollowUp}
      />

      <LeadDetails
        key={lead.updatedAt.toISOString()}
        id={lead.id}
        fullName={lead.fullName}
        phone={lead.phone}
        email={lead.email}
        message={lead.message}
      >
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <Item label="טלפון">
            {lead.phone ? (
              <a href={`tel:${lead.phone}`} dir="ltr" className="text-petrol hover:underline">
                {formatPhone(lead.phone)}
              </a>
            ) : (
              "—"
            )}
          </Item>
          <Item label="מייל">
            {lead.email ? (
              <a href={`mailto:${lead.email}`} dir="ltr" className="text-petrol hover:underline">
                {lead.email}
              </a>
            ) : (
              "—"
            )}
          </Item>
          <Item label="התקבל">{formatDateTime(lead.receivedAt)}</Item>
          <Item label="אישור מדיניות פרטיות">{lead.privacyConsent ? "כן" : "לא"}</Item>
          <Item label="הגיע מעמוד">
            {lead.sourcePageUrl ? (
              <a href={lead.sourcePageUrl} target="_blank" rel="noreferrer" className="text-petrol hover:underline">
                {lead.sourcePageTitle ?? lead.sourcePageUrl}
              </a>
            ) : (
              (lead.sourcePageTitle ?? "—")
            )}
          </Item>
          <Item label="הודעה מהטופס">{lead.message ?? <span className="text-ink/40">ריק</span>}</Item>
        </dl>
      </LeadDetails>

      <section className={card}>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-petrol">טיפול בליד</h2>
          <p className="text-sm text-ink/50">עודכן לאחרונה: {formatDateTime(lead.updatedAt)}</p>
        </div>
        {/* key: אחרי כל שמירה הטופס נטען מחדש עם הערכים מהמסד, כדי שלא יוצגו ערכים ישנים. */}
        <EditLeadForm
          key={lead.updatedAt.toISOString()}
          id={lead.id}
          status={lead.status}
          statuses={LEAD_STATUSES}
          serviceId={lead.serviceId}
          services={services}
          nextFollowUp={lead.nextFollowUp}
          callSummary={lead.callSummary}
        />
      </section>

      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold text-petrol">יומן שיחות</h2>
        <CallLog
          owner={{ leadId: lead.id }}
          calls={callData.calls}
          today={callData.today}
          nowTime={callData.nowTime}
          kinds={CALL_KINDS}
        />
      </section>

      <section id="convert" className={`${card} scroll-mt-6`}>
        <h2 className="mb-5 text-lg font-semibold text-petrol">המרה ללקוח</h2>
        {lead.customerId ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p>
              הליד הומר ללקוח:{" "}
              <Link href={`/customers/${lead.customerId}`} className="font-semibold text-petrol hover:underline">
                {row.customerName}
              </Link>
            </p>
            <Link href={`/quotes/new?customer=${lead.customerId}&lead=${lead.id}`} className={secondaryButton}>
              + הצעת מחיר
            </Link>
          </div>
        ) : (
          <ConvertLeadForm id={lead.id} fullName={lead.fullName} customerTypes={CUSTOMER_TYPES} />
        )}
      </section>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink/60">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
