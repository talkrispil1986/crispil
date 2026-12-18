import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser, signOut } from "@/auth";

const modules = [
  { title: "לידים ופניות", note: "שלב 3: רשימה, סטטוס, סיכום שיחה והמרה ללקוח" },
  { title: "לקוחות ואנשי קשר", note: "שלב 4" },
  { title: "הצעות מחיר", note: "שלב 5" },
  { title: "עבודות ופרויקטים", note: "שלב 6" },
];

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-sand">קריספיל מקצועות הים</p>
            <p className="text-lg font-bold">מערכת ניהול לקוחות</p>
          </div>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button
              type="submit"
              className="rounded-full px-4 py-2 text-sm ring-1 ring-white/30 transition hover:bg-white/10"
            >
              יציאה
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <Suspense fallback={<p className="text-ink/60">טוען…</p>}>
          <Dashboard />
        </Suspense>
      </main>
    </div>
  );
}

// Everything that depends on the user (and later, on data) renders only after the session check.
async function Dashboard() {
  const session = await requireUser();
  if (!session) redirect("/login");

  return (
    <>
      <h1 className="text-2xl font-bold">שלום {session.user?.name ?? ""}</h1>
      <p className="mt-1 text-ink/70">המערכת בבנייה. המודולים יתווספו לפי הסדר.</p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {modules.map((m) => (
          <li key={m.title} className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
            <h2 className="text-lg font-semibold text-petrol">{m.title}</h2>
            <p className="mt-1 text-sm text-ink/60">{m.note}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
