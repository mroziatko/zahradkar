import { auth } from "@/auth";
import { confirmReport } from "@/lib/pests/pests";

// POST: "I see it too". Not for your own report or a resolved one (ADR-0028).
export async function POST(_request: Request, { params }: RouteContext<"/api/pests/[id]/confirm">) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const r = await confirmReport(user.id!, (await params).id);
  if (r === "not-found") return Response.json({ error: "not found" }, { status: 404 });
  return r === "ok" ? Response.json({ ok: true }) : Response.json({ error: "refused" }, { status: 409 });
}
