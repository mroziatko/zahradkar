import { shapeDistance } from "./geometry.ts";
import type { Shape } from "./types.ts";

export const DEFAULT_NEIGHBOUR_M = 1.5;

type B = { id: string; shape: Shape };

/** Canonical order of a pair, so (a,b) and (b,a) are the same key. */
export const pairOf = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);
export const pairKey = (a: string, b: string) => pairOf(a, b).join("|");

/** Pairs of beds whose edges are at most `thresholdM` apart. */
export function autoPairs(beds: B[], thresholdM: number): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i < beds.length; i++) for (let j = i + 1; j < beds.length; j++) {
    if (shapeDistance(beds[i].shape, beds[j].shape) <= thresholdM) out.push(pairOf(beds[i].id, beds[j].id));
  }
  return out;
}

/** Overrides: `neighbour: true` forces a pair, `false` removes it. Returns the effective pairs. */
export function effectivePairs(auto: [string, string][], overrides: { a: string; b: string; neighbour: boolean }[]) {
  const set = new Set(auto.map(([a, b]) => pairKey(a, b)));
  for (const o of overrides) set[o.neighbour ? "add" : "delete"](pairKey(o.a, o.b));
  return [...set].map((k) => k.split("|") as [string, string]);
}

/** Ids of beds that neighbour any bed in `mine`, excluding `mine` itself. */
export function neighbourIds(pairs: { a: string; b: string }[], mine: Set<string>) {
  const out = new Set<string>();
  for (const { a, b } of pairs) {
    if (mine.has(a) && !mine.has(b)) out.add(b);
    if (mine.has(b) && !mine.has(a)) out.add(a);
  }
  return out;
}
