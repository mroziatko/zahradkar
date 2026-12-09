import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bedNeighbourOverrides, beds, gardenSettings } from "@/db/schema";
import { autoPairs, DEFAULT_NEIGHBOUR_M, effectivePairs, pairKey, pairOf } from "@/lib/map/neighbours";

export const MAX_THRESHOLD_M = 20;

export async function getThreshold() {
  const [row] = await db.select().from(gardenSettings).where(eq(gardenSettings.id, 1));
  return row?.neighbourThresholdM ?? DEFAULT_NEIGHBOUR_M;
}

/** Returns false for a value that is not a sensible distance. */
export async function setThreshold(m: unknown) {
  if (typeof m !== "number" || !Number.isFinite(m) || m < 0 || m > MAX_THRESHOLD_M) return false;
  await db.insert(gardenSettings).values({ id: 1, neighbourThresholdM: m }).onConflictDoUpdate({ target: gardenSettings.id, set: { neighbourThresholdM: m } });
  return true;
}

/** Active beds, the threshold and every neighbour pair with its origin. Bed numbers only (ADR-0007). */
export async function neighbourOverview() {
  const [threshold, bedRows, overrides] = await Promise.all([
    getThreshold(),
    db.select({ id: beds.id, number: beds.number, shape: beds.shape }).from(beds).where(eq(beds.active, true)),
    db.select().from(bedNeighbourOverrides),
  ]);
  const active = new Set(bedRows.map((b) => b.id));
  const live = overrides.filter((o) => active.has(o.bedA) && active.has(o.bedB)).map((o) => ({ a: o.bedA, b: o.bedB, neighbour: o.neighbour }));
  const auto = autoPairs(bedRows, threshold);
  const autoKeys = new Set(auto.map(([a, b]) => pairKey(a, b)));
  const pairs = effectivePairs(auto, live).map(([a, b]) => ({ a, b, manual: !autoKeys.has(pairKey(a, b)) }));
  return { threshold, beds: bedRows.map((b) => ({ id: b.id, number: b.number })), pairs };
}

/** Makes a pair a neighbour or not; drops the override when it agrees with the automatic result. Returns false for unknown beds. */
export async function setNeighbour(x: string, y: string, neighbour: boolean) {
  if (x === y) return false;
  const [a, b] = pairOf(x, y);
  const rows = await db.select({ id: beds.id, shape: beds.shape }).from(beds).where(eq(beds.active, true));
  if (!rows.some((r) => r.id === a) || !rows.some((r) => r.id === b)) return false;
  const isAuto = autoPairs(rows, await getThreshold()).some(([p, q]) => p === a && q === b);
  if (neighbour === isAuto) await db.delete(bedNeighbourOverrides).where(and(eq(bedNeighbourOverrides.bedA, a), eq(bedNeighbourOverrides.bedB, b)));
  else await db.insert(bedNeighbourOverrides).values({ bedA: a, bedB: b, neighbour }).onConflictDoUpdate({ target: [bedNeighbourOverrides.bedA, bedNeighbourOverrides.bedB], set: { neighbour } });
  return true;
}
