export const SCOPES = ["bed", "point", "garden"] as const;
export type Scope = (typeof SCOPES)[number];

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const MAX_COORD_M = 10000;

/** Validates a pest report. A bed report needs bedId, a point report x and y (metres), a garden report neither. */
export function parseReport(input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>;
  const title = str(b.title), note = str(b.note), fileId = str(b.fileId) || null, bedId = str(b.bedId);
  if (!SCOPES.includes(b.scope as Scope) || !title || title.length > 120 || note.length > 1000) return null;
  const scope = b.scope as Scope;
  if (scope === "bed") return bedId ? { scope, title, note, fileId, bedId, x: null, y: null } : null;
  if (scope === "garden") return { scope, title, note, fileId, bedId: null, x: null, y: null };
  const [x, y] = [b.x, b.y];
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > MAX_COORD_M || Math.abs(y) > MAX_COORD_M) return null;
  return { scope, title, note, fileId, bedId: null, x, y };
}
export type ParsedReport = NonNullable<ReturnType<typeof parseReport>>;
