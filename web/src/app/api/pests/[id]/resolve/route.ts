import { auth } from "@/auth";
import { resolveReport } from "@/lib/pests/pests";

// PUT: the reporter or the admin closes the report (ADR-0028).
export async function PUT(_request: Request, { params }: RouteContext<"/api/pests/[id]/resolve">) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const r = await resolveReport(user.id!, user.role === "admin", (await params).id);
  if (r === "not-found") return Response.json({ error: "not found" }, { status: 404 });
  return r === "ok" ? Response.json({ ok: true }) : Response.json({ error: "forbidden" }, { status: 403 });
}
