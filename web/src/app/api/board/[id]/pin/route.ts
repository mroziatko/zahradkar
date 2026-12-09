import { auth } from "@/auth";
import { setPinned } from "@/lib/board/board";

// Admin only. PUT { pinned: boolean }.
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
  const b = await request.json().catch(() => null);
  if (typeof b?.pinned !== "boolean") return Response.json({ error: "invalid" }, { status: 400 });
  return (await setPinned((await params).id, b.pinned)) ? Response.json({ ok: true }) : Response.json({ error: "not found" }, { status: 404 });
}
