import { auth } from "@/auth";
import { setDisplayName } from "@/lib/board/board";
import { parseDisplayName } from "@/lib/board/parse";

// PUT { displayName }: the name shown on the board only (ADR-0007, ADR-0027).
export async function PUT(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const n = parseDisplayName(await request.json().catch(() => null));
  if (!n) return Response.json({ error: "invalid" }, { status: 400 });
  await setDisplayName(user.id!, n);
  return Response.json({ ok: true });
}
