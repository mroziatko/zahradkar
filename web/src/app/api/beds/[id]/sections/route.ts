import { auth } from "@/auth";
import { editableBed, InvalidSections, saveSections, sectionsOf } from "@/lib/beds/sections";

async function bedOf(params: Promise<{ id: string }>) {
  const user = (await auth())?.user;
  if (!user) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
  const bed = await editableBed(user.id!, user.role === "admin", (await params).id);
  return bed ? { bed } : { error: Response.json({ error: "not found" }, { status: 404 }) };
}

// GET → sections of a bed the user tends (admins: any). PUT { sections } replaces them.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  return r.error ?? Response.json({ sections: await sectionsOf(r.bed!) });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  if (r.error) return r.error;
  const body = await request.json().catch(() => null);
  try {
    await saveSections(r.bed!, body?.sections);
    return Response.json({ ok: true });
  } catch (err) {
    if (err instanceof InvalidSections) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }
}
