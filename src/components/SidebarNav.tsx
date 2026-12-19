"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/Icon";

export const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "דשבורד", icon: "dashboard" },
  { href: "/leads", label: "לידים ופניות", icon: "leads" },
  { href: "/customers", label: "לקוחות", icon: "customer" },
  { href: "/quotes", label: "הצעות מחיר", icon: "quote" },
];

const base = "flex items-center gap-3 rounded-xl px-4 py-2.5 text-[15px] transition";

// בלי הדגשה: מוצג עד שהכתובת ידועה (Suspense), ואז מוחלף בגרסה המודגשת.
export function SidebarNavStatic() {
  return <NavList active={null} />;
}

export function SidebarNav() {
  const pathname = usePathname();
  const active = NAV.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)))?.href ?? null;
  return <NavList active={active} />;
}

function NavList({ active }: { active: string | null }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="תפריט ראשי">
      {NAV.map((n) => {
        const on = n.href === active;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`${base} ${on ? "bg-petrol font-semibold text-white shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
          >
            <Icon name={n.icon} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
