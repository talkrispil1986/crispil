import type { NextRequest } from "next/server";
import { requireUser } from "@/auth";
import { getFile } from "@/lib/team";

// פתיחת קובץ של עובד. רק למי שמחובר, ובלי שמירה במטמון של דפדפן או שרת ביניים.
export async function GET(req: NextRequest, ctx: { params: Promise<{ fileId: string }> }) {
  if (!(await requireUser())) return new Response("Unauthorized", { status: 401 });
  const id = Number((await ctx.params).fileId);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });
  const f = await getFile(id);
  if (!f) return new Response("Not found", { status: 404 });
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Length": String(f.data.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(f.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
