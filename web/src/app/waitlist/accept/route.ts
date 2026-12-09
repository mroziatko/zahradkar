import { accept } from "@/lib/waitlist/offers";

// The link in the offer e-mail (ADR-0031). GET only shows the confirm page, because mail scanners open links;
// the POST from that page creates the account and assigns the bed.
const see = (path: string) => new Response(null, { status: 303, headers: { location: path } });

export const GET = (request: Request) => see(`/waitlist?offer=${encodeURIComponent(new URL(request.url).searchParams.get("token") ?? "")}`);

export async function POST(request: Request) {
  const token = (await request.formData()).get("token");
  return see(`/waitlist?${typeof token === "string" && (await accept(token)) ? "accepted=1" : "error=offer"}`);
}
