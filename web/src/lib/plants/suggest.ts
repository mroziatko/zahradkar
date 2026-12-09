// Pure ranking of plants by fit with neighbouring beds' crops (ADR-0022); no imports so node:test can load it.
export type Rel = "good" | "bad" | "neutral";
export type Neighbour = { number: string; crops: string[] };
/** unknown: the neighbour grows nothing known, or no pair is on record for it. */
export type Fit = Rel | "unknown";
export type Suggestion = { plantId: string; verdict: "conflict" | "fit" | "neutral"; fits: { number: string; fit: Fit }[] };

const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const pairMap = (rows: { plantA: string; plantB: string; relation: Rel }[]) => new Map(rows.map((r) => [key(r.plantA, r.plantB), r.relation]));

/** A neighbour's fit with a plant: bad beats good beats neutral over all its crops. */
export function fitOf(plantId: string, crops: string[], pairs: Map<string, Rel>): Fit {
  const rels = crops.map((c) => pairs.get(key(plantId, c)));
  return (["bad", "good", "neutral"] as const).find((r) => rels.includes(r)) ?? "unknown";
}

/** Ranks plants: no conflict first, then most good neighbours, then fewest unknown, then input order. */
export function suggest(plantIds: string[], neighbours: Neighbour[], pairs: Map<string, Rel>): Suggestion[] {
  const count = (s: Suggestion, f: Fit) => s.fits.filter((x) => x.fit === f).length;
  return plantIds
    .map((plantId) => {
      const fits = neighbours.map((n) => ({ number: n.number, fit: fitOf(plantId, n.crops, pairs) }));
      const s: Suggestion = { plantId, verdict: "neutral", fits };
      s.verdict = count(s, "bad") ? "conflict" : count(s, "good") ? "fit" : "neutral";
      return s;
    })
    .sort((a, b) => Number(a.verdict === "conflict") - Number(b.verdict === "conflict") || count(b, "good") - count(a, "good") || count(a, "unknown") - count(b, "unknown"));
}
