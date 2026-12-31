import Image from "next/image";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser, signIn } from "@/auth";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm ring-1 ring-black/5">
        <Image src="/crispil-logo-dark.svg" alt="קריספיל עבודות ימיות" width={523} height={168} className="h-auto w-44" unoptimized priority />
        <h1 className="mt-5 text-2xl font-bold text-ink">מערכת ניהול לקוחות</h1>
        <p className="mt-3 text-sm text-ink/70">הכניסה למשתמשים מורשים בלבד.</p>

        <Suspense fallback={null}>
          <LoginStatus searchParams={searchParams} />
        </Suspense>

        <form
          className="mt-6"
          action={async () => {
            "use server";
            await signIn("github", { redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-full bg-petrol px-5 py-3 font-semibold text-white transition hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
          >
            כניסה עם GitHub
          </button>
        </form>
      </div>
    </main>
  );
}

async function LoginStatus({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await requireUser()) redirect("/");
  const { error } = await searchParams;
  if (!error) return null;

  return (
    <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
      {error === "AccessDenied" ? "החשבון הזה לא מורשה להיכנס למערכת." : "הכניסה לא הצליחה. נסי שוב."}
    </p>
  );
}
