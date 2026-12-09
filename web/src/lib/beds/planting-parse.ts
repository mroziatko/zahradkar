export type Status = "planned" | "planted";

/** Validates a new planting: a season is this or next calendar year; a plan for next season stays a plan. */
export function parsePlanting(input: unknown, year: number, sectionIds: string[]) {
  const b = (input ?? {}) as Record<string, unknown>;
  const season = Number(b.season), status = b.status;
  if (typeof b.sectionId !== "string" || !sectionIds.includes(b.sectionId)) return null;
  if (typeof b.plantId !== "string" || !b.plantId) return null;
  if (season !== year && season !== year + 1) return null;
  if (status !== "planned" && status !== "planted") return null;
  if (status === "planted" && season !== year) return null;
  return { sectionId: b.sectionId, plantId: b.plantId, season, status: status as Status };
}

