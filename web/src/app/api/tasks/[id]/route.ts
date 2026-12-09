import { auth } from "@/auth";
import { assignTask, deleteTask } from "@/lib/tasks/tasks";

// Admin only. PUT { assigneeId: string | null } assigns or unassigns; DELETE removes the task and its history.
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
  const b = await request.json().catch(() => null);
  if (b?.assigneeId !== null && typeof b?.assigneeId !== "string") return Response.json({ error: "invalid" }, { status: 400 });
  return (await assignTask((await params).id, b.assigneeId)) ? Response.json({ ok: true }) : Response.json({ error: "not found" }, { status: 404 });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
  return (await deleteTask((await params).id)) ? Response.json({ ok: true }) : Response.json({ error: "not found" }, { status: 404 });
}
