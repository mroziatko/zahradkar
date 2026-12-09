import { timingSafeEqual } from "node:crypto";
import { runDigest } from "@/lib/notify/notify";
import { purgeClosed, remindOverdue } from "@/lib/waitlist/offers";

const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Weekly trigger for Vercel Cron or any external scheduler: GET with `Authorization: Bearer $CRON_SECRET`, scheduled weekly; sends at most once per six days. 404 when CRON_SECRET is unset.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "not found" }, { status: 404 });
  if (!safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json({ sent: await runDigest(), reminded: await remindOverdue(), purged: await purgeClosed() });
}
