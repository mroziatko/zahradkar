import { auth } from "@/auth";
import { assign, assignmentOverview, unassign } from "@/lib/beds/assignments";

async function isAdmin() {
  return (await auth())?.user.role === "admin";
}

// GET → active beds, people and links (admin).
export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "forbidden" }, { status: 403 });
  return Response.json(await assignmentOverview());
}

// POST { bedId, userId } assigns, DELETE { bedId, userId } removes (admin).
export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "forbidden" }, { status: 403 });
  const b = await request.json().catch(() => null);
  if (typeof b?.bedId !== "string" || typeof b?.userId !== "string") return Response.json({ error: "bedId and userId required" }, { status: 400 });
  return (await assign(b.bedId, b.userId)) ? Response.json({ ok: true }) : Response.json({ error: "unknown bed or user" }, { status: 404 });
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "forbidden" }, { status: 403 });
  const b = await request.json().catch(() => null);
  if (typeof b?.bedId !== "string" || typeof b?.userId !== "string") return Response.json({ error: "bedId and userId required" }, { status: 400 });
  await unassign(b.bedId, b.userId);
  return Response.json({ ok: true });
}
