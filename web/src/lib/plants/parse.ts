// Pure helpers for plant input from browser forms; no imports so node:test can load them.
export const RELATIONS = ["good", "bad", "neutral"] as const;
export type Relation = (typeof RELATIONS)[number];

export type PlantInput = { latin: string; nameSk: string; nameEn: string; sowMonths: number[]; plantMonths: number[] };

/** Keeps valid month numbers 1..12, sorted and unique. */
export function parseMonths(values: unknown[]): number[] {
  const set = new Set<number>();
  for (const v of values) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 12) set.add(n);
  }
  return [...set].sort((a, b) => a - b);
}

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 120);

/** Latin name is the key, so it is required; returns null when it is missing. */
export function parsePlant(f: FormData): PlantInput | null {
  const latin = clean(f.get("latin"));
  if (!latin) return null;
  return { latin, nameSk: clean(f.get("nameSk")), nameEn: clean(f.get("nameEn")), sowMonths: parseMonths(f.getAll("sow")), plantMonths: parseMonths(f.getAll("plant")) };
}

/** Companion rows store each pair once, ordered by id. */
export const orderPair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

export const isRelation = (v: unknown): v is Relation => RELATIONS.includes(v as never);
