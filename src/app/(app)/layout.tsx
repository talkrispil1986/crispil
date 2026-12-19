import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/auth";
import { Icon } from "@/components/Icon";
import { SidebarNav, SidebarNavStatic } from "@/components/SidebarNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:flex">
      <aside className="flex flex-col bg-ink px-4 py-6 text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0">
        <Link href="/" className="mb-8 block px-2" aria-label="קריספיל, לדשבורד">
          <Image src="/crispil-logo-white.png" alt="קריספיל מקצועות הים" width={524} height={173} className="h-auto w-44" priority />
        </Link>
        <Suspense fallback={<SidebarNavStatic />}>
          <SidebarNav />
        </Suspense>
        <form
          className="mt-6 lg:mt-auto"
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-[15px] text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="logout" />
            יציאה
          </button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
