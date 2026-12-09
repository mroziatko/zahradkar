import { auth } from "@/auth";
import { editableBed, sectionsOf } from "@/lib/beds/sections";
import { addEntry, entriesOf } from "@/lib/beds/field-book";
import { isEntryType, parseEntry } from "@/lib/beds/field-book-parse";

async function bedOf(params: Promise<{ id: string }>) {
  const user = (await auth())?.user;
  if (!user) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
  const bed = await editableBed(user.id!, user.role === "admin", (await params).id);
  return bed ? { bed, user } : { error: Response.json({ error: "not found" }, { status: 404 }) };
}

// Only the bed's gardeners and the admin (ADR-0007, ADR-0021).
// GET ?type=&section= → entries; POST { type, title, note?, sectionId?, fileId?, plantingId? }.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  if (r.error) return r.error;
  const q = new URL(request.url).searchParams;
  const type = q.get("type");
  const entries = await entriesOf(r.bed!.id, { type: isEntryType(type) ? type : undefined, sectionId: q.get("section") || undefined });
  return Response.json({ entries: entries });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await bedOf(params);
  if (r.error) return r.error;
  const sections = await sectionsOf(r.bed!);
  const e = parseEntry(await request.json().catch(() => null), sections.map((s) => s.id));
  return e && (await addEntry(r.bed!.id, r.user!.id!, e, new Date().getFullYear())) ? Response.json({ ok: true }, { status: 201 }) : Response.json({ error: "invalid" }, { status: 400 });
}
