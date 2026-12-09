import { auth } from "@/auth";
import { sendAlert } from "@/lib/beds/unmaintained";

// POST { kind: "remind" | "admin" } on a neighbouring bed that is over the threshold: anonymous reminder or report (ADR-0023).
export async function POST(request: Request, { params }: RouteContext<"/api/beds/[id]/alerts">) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const b = await request.json().catch(() => null);
  if (b?.kind !== "remind" && b?.kind !== "admin") return Response.json({ error: "kind must be remind or admin" }, { status: 400 });
  const r = await sendAlert(user.id, id, b.kind);
  if (r === "ok") return Response.json({ ok: true }, { status: 201 });
  return r === "forbidden" ? Response.json({ error: "not found" }, { status: 404 }) : Response.json({ error: r }, { status: r === "repeat" ? 429 : 409 });
}
