import { parseApplication, rateLimiter } from "@/lib/waitlist/parse";
import { apply } from "@/lib/waitlist/waitlist";

// Public form post (ADR-0030): honeypot field "website", 5 applications per hour per client address, no CAPTCHA.
// shortcut: counters live in this process and the address is the last X-Forwarded-For entry (appended by our reverse proxy; earlier ones are client-forged), so it only holds behind that proxy; use a shared store when scaling out.
const allowed = rateLimiter(5, 60 * 60 * 1000);
const back = (q: string) => new Response(null, { status: 303, headers: { location: `/waitlist?${q}` } });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
  if (!allowed(ip)) return back("error=rate");
  const a = parseApplication(await request.formData().catch(() => new FormData()));
  if (a === "bot") return back("sent=1"); // look successful, store nothing
  if (!a) return back("error=invalid");
  await apply(a, process.env.AUTH_URL ?? new URL(request.url).origin);
  return back("sent=1");
}
