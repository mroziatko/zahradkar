import { auth } from "@/auth";
import { claimTask, releaseTask } from "@/lib/tasks/tasks";

// POST claims an unassigned task (409 when taken); DELETE releases your own.
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const r = await claimTask((await params).id, user.id!);
  return r === "ok" ? Response.json({ ok: true }) : Response.json({ error: r }, { status: r === "missing" ? 404 : 409 });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return (await releaseTask((await params).id, user.id!)) ? Response.json({ ok: true }) : Response.json({ error: "not yours" }, { status: 409 });
}
