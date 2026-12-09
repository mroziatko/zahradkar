import { auth } from "@/auth";
import { addComment, displayNameOf } from "@/lib/board/board";
import { parseComment } from "@/lib/board/parse";

// POST { body } needs a display name (ADR-0027).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = parseComment(await request.json().catch(() => null));
  if (!body) return Response.json({ error: "invalid" }, { status: 400 });
  if (!(await displayNameOf(user.id!))) return Response.json({ error: "display name needed" }, { status: 409 });
  return (await addComment(user.id!, (await params).id, body)) ? Response.json({ ok: true }, { status: 201 }) : Response.json({ error: "not found" }, { status: 404 });
}
