import { RECURRENCES, type Recurrence } from "./period.ts";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function parseTask(input: unknown) {
  const b = (input ?? {}) as Record<string, unknown>, title = str(b.title), note = str(b.note);
  const recurrence = b.recurrence as Recurrence;
  if (!title || title.length > 120 || note.length > 500 || !RECURRENCES.includes(recurrence)) return null;
  return { title, note, recurrence };
}
