import { auth } from "@/auth";
import { createTask, listAll, listForUser } from "@/lib/tasks/tasks";
import { parseTask } from "@/lib/tasks/parse";

// GET: { mine, open } for the user (the admin gets { all }). POST (admin) { title, note?, recurrence } (ADR-0029).
export async function GET() {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(user.role === "admin" ? { all: await listAll() } : await listForUser(user.id!));
}

export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
  const t = parseTask(await request.json().catch(() => null));
  if (!t) return Response.json({ error: "invalid" }, { status: 400 });
  await createTask(t);
  return Response.json({ ok: true }, { status: 201 });
}
