import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/auth";
import { Icon } from "@/components/Icon";
import { LeadsLive } from "@/components/LeadsLive";
import { MobileMenu } from "@/components/MobileMenu";
import { SidebarNav, SidebarNavStatic } from "@/components/SidebarNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:flex">
      <aside className="relative flex flex-col bg-ink px-4 py-5 lg:py-6 text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0">
        <Link
          href="/"
          className="block px-2 lg:mb-8"
          aria-label="קריספיל, לדשבורד"
        >
          <Image
            src="/crispil-logo-white.svg"
            alt="קריספיל עבודות ימיות"
            width={523}
            height={168}
            className="h-auto w-36 lg:w-44"
            unoptimized
            priority
          />
        </Link>
        <MobileMenu>
          <div className="min-h-0 overflow-y-auto">
            <Suspense fallback={<SidebarNavStatic />}>
              <SidebarNav />
            </Suspense>
          </div>
          <form
            className="mt-4 border-t border-white/10 pt-4 lg:mt-auto"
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
        </MobileMenu>
      </aside>
      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <LeadsLive />
    </div>
  );
}
