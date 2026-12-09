import { auth } from "@/auth";
import { ConflictError, getMapRow, saveDraft } from "@/lib/map/store";

// GET → published map (any signed-in user). GET ?draft → admin's draft.
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const wantsDraft = new URL(request.url).searchParams.has("draft");
  if (wantsDraft && session.user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });

  const row = await getMapRow();
  return wantsDraft
    ? Response.json({ map: row.draft, updatedAt: row.updatedAt.toISOString(), publishedAt: row.publishedAt?.toISOString() ?? null })
    : Response.json({ map: row.published, publishedAt: row.publishedAt?.toISOString() ?? null });
}

// PUT { map, baseUpdatedAt } → saves the draft (admin).
export async function PUT(request: Request) {
  const session = await auth();
  if (session?.user.role !== "admin") return Response.json({ error: "forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.baseUpdatedAt !== "string") return Response.json({ error: "baseUpdatedAt required" }, { status: 400 });
  try {
    const updatedAt = await saveDraft(body.map, body.baseUpdatedAt);
    return Response.json({ updatedAt: updatedAt.toISOString() });
  } catch (err) {
    if (err instanceof ConflictError) return Response.json({ error: "conflict" }, { status: 409 });
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
