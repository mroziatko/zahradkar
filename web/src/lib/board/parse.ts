export const CATEGORIES = ["operations", "community", "exchange"] as const;
export type Category = (typeof CATEGORIES)[number];
export const isCategory = (v: unknown): v is Category => CATEGORIES.includes(v as Category);

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const obj = (v: unknown) => (v ?? {}) as Record<string, unknown>;

export function parsePost(input: unknown) {
  const b = obj(input), title = str(b.title), body = str(b.body);
  if (!isCategory(b.category) || !title || title.length > 120 || body.length > 2000) return null;
  return { category: b.category, title, body };
}

export function parseComment(input: unknown) {
  const body = str(obj(input).body);
  return body && body.length <= 1000 ? body : null;
}

export function parseDisplayName(input: unknown) {
  const n = str(obj(input).displayName);
  return n && n.length <= 40 ? n : null;
}
