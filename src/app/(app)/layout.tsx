import Link from "next/link";
import { signOut } from "@/auth";

const nav = [
  { href: "/", label: "ראשי" },
  { href: "/leads", label: "לידים" },
  { href: "/customers", label: "לקוחות" },
  { href: "/quotes", label: "הצעות מחיר" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4">
          <div className="flex items-center gap-8">
            <Link href="/">
              <p className="text-xs font-semibold text-sand">קריספיל מקצועות הים</p>
              <p className="text-lg font-bold">מערכת ניהול לקוחות</p>
            </Link>
            <nav className="flex gap-1 text-sm">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-full px-4 py-2 transition hover:bg-white/10">
                  {n.label}
                </Link>
              ))}
            </nav>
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
      <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
    </div>
  );
}
