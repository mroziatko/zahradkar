import { auth } from "@/auth";
import { completeTask } from "@/lib/tasks/tasks";

// Marks the current occurrence done: the assignee, or anyone for an unassigned task. 409 when already done.
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const r = await completeTask((await params).id, user.id!);
  if (r === "ok") return Response.json({ ok: true });
  return Response.json({ error: r }, { status: r === "missing" ? 404 : r === "forbidden" ? 403 : 409 });
}
