import { auth } from "@/auth";
import { addPost, boardPosts, displayNameOf } from "@/lib/board/board";
import { isCategory, parsePost } from "@/lib/board/parse";

// Any signed-in user reads the board. POST { category, title, body? } needs a display name (ADR-0027).
export async function GET(request: Request) {
  if (!(await auth())?.user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const c = new URL(request.url).searchParams.get("category");
  return Response.json({ posts: await boardPosts(isCategory(c) ? c : undefined) });
}

export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const p = parsePost(await request.json().catch(() => null));
  if (!p) return Response.json({ error: "invalid" }, { status: 400 });
  if (!(await displayNameOf(user.id!))) return Response.json({ error: "display name needed" }, { status: 409 });
  await addPost(user.id!, p);
  return Response.json({ ok: true }, { status: 201 });
}
