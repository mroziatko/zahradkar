import { auth } from "@/auth";
import { editableBed, sectionsOf } from "@/lib/beds/sections";
import { parsePlanting } from "@/lib/beds/planting-parse";
import { addPlanting, confirmPlanting, plantingsOf, removePlanting } from "@/lib/beds/plantings";

async function bedOf(params: Promise<{ id: string }>) {
  const user = (await auth())?.user;
  if (!user) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
  const bed = await editableBed(user.id!, user.role === "admin", (await params).id);
  return bed ? { bed } : { error: Response.json({ error: "not found" }, { status: 404 }) };
}

const bad = () => Response.json({ error: "invalid" }, { status: 400 });
const year = () => new Date().getFullYear();

// Same access as sections: the bed's gardeners and the admin. GET → plantings; POST { sectionId, plantId, season, status };
// PATCH { id } confirms a plan; DELETE ?id= removes one.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  return r.error ?? Response.json({ plantings: await plantingsOf(r.bed!.id) });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  if (r.error) return r.error;
  const sections = await sectionsOf(r.bed!);
  const p = parsePlanting(await request.json().catch(() => null), year(), sections.map((s) => s.id));
  return p && (await addPlanting(r.bed!.id, p)) ? Response.json({ ok: true }) : bad();
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  if (r.error) return r.error;
  const body = await request.json().catch(() => null);
  return typeof body?.id === "string" && (await confirmPlanting(r.bed!.id, body.id, year())) ? Response.json({ ok: true }) : bad();
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  if (r.error) return r.error;
  const id = new URL(request.url).searchParams.get("id");
  return id && (await removePlanting(r.bed!.id, id)) ? Response.json({ ok: true }) : bad();
}
