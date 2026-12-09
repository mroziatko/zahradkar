import { auth } from "@/auth";
import { createReport, listReports } from "@/lib/pests/pests";
import { parseReport } from "@/lib/pests/parse";

// Any signed-in user reads and files pest reports; the reporter is never named (ADR-0028).
// POST { scope: "bed" | "point" | "garden", title, note?, bedId?, x?, y?, fileId? }.
export async function GET() {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json({ reports: await listReports(user.id!) });
}

export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const r = parseReport(await request.json().catch(() => null));
  if (!r || (await createReport(user.id!, r)) !== "ok") return Response.json({ error: "invalid" }, { status: 400 });
  return Response.json({ ok: true }, { status: 201 });
}
