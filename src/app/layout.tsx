import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const assistant = localFont({
  src: [
    { path: "./fonts/Assistant-Regular.woff2", weight: "400" },
    { path: "./fonts/Assistant-SemiBold.woff2", weight: "600" },
    { path: "./fonts/Assistant-Bold.woff2", weight: "700" },
  ],
  variable: "--font-assistant",
  display: "swap",
});

export const metadata: Metadata = {
  title: "קריספיל | CRM",
  description: "מערכת ניהול לקוחות פנימית",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl" className={assistant.variable}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
