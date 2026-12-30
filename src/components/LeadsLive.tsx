"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// בודק כל 15 שניות (רק כשהלשונית פתוחה מול העיניים) אם נכנס ליד חדש.
// אם כן: מרענן את הנתונים במסך בלי טעינה מחדש, ומציג הודעה קטנה.
const EVERY_MS = 15_000;

export function LeadsLive() {
  const router = useRouter();
  const last = useRef<number | null>(null);
  const [fresh, setFresh] = useState(0);

  useEffect(() => {
    let stop = false;
    async function check() {
      if (stop || document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/leads/latest", { cache: "no-store" });
        if (!r.ok) return;
        const { latest } = (await r.json()) as { latest: number };
        if (last.current !== null && latest > last.current) {
          setFresh((n) => n + 1);
          router.refresh();
        }
        last.current = latest;
      } catch {
        /* רשת לא זמינה: ננסה בפעם הבאה */
      }
    }
    check();
    const t = setInterval(check, EVERY_MS);
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [router]);

  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(0), 6000);
    return () => clearTimeout(t);
  }, [fresh]);

  if (!fresh) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 left-6 z-50 rounded-xl bg-petrol px-5 py-3 text-sm font-medium text-white shadow-lg"
    >
      {fresh > 1 ? `נכנסו ${fresh} לידים חדשים` : "נכנס ליד חדש"}
    </div>
  );
}
