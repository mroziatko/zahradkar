export const ENTRY_TYPES = ["planting", "care", "harvest", "pests"] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];
export const isEntryType = (v: unknown): v is EntryType => ENTRY_TYPES.includes(v as EntryType);

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Validates a new entry. sectionId/fileId/plantingId are optional; a planting id only makes sense for a "planting" entry, `report` (publish to the pest list) only for "pests". */
export function parseEntry(input: unknown, sectionIds: string[]) {
  const b = (input ?? {}) as Record<string, unknown>;
  const title = str(b.title), note = str(b.note);
  const sectionId = str(b.sectionId) || null, fileId = str(b.fileId) || null, plantingId = str(b.plantingId) || null;
  if (!isEntryType(b.type) || !title || title.length > 120 || note.length > 1000) return null;
  if (sectionId && !sectionIds.includes(sectionId)) return null;
  if (plantingId && b.type !== "planting") return null;
  return { type: b.type, title, note, sectionId, fileId, plantingId, report: b.type === "pests" && b.report === true };
}
