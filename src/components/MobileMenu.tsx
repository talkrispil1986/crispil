"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

// בטלפון התפריט מקופל מאחורי כפתור ☰ ונסגר אחרי בחירת עמוד. במסך רחב הוא תמיד פתוח.
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="main-menu"
        aria-label={open ? "סגירת התפריט" : "פתיחת התפריט"}
        className="absolute left-4 top-5 rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white lg:hidden"
      >
        <Icon name={open ? "close" : "menu"} className="h-6 w-6" />
      </button>
      <div
        id="main-menu"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className={`${open ? "flex" : "hidden"} min-h-0 flex-1 flex-col pt-6 lg:flex lg:pt-0`}
      >
        {children}
      </div>
    </>
  );
}
