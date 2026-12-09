import { verify } from "@/lib/waitlist/waitlist";

// The link in the verification e-mail (ADR-0030).
export async function GET(request: Request) {
  const ok = await verify(new URL(request.url).searchParams.get("token") ?? "");
  return new Response(null, { status: 303, headers: { location: `/waitlist?${ok ? "verified=1" : "error=token"}` } });
}
