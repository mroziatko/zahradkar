import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { plantings } from "@/db/schema";
import { neighbourIds } from "@/lib/map/neighbours";
import { listCompanions, listPlants } from "@/lib/plants/store";
import { pairMap, suggest } from "@/lib/plants/suggest.ts";
import { neighbourOverview } from "./neighbours";

/** Approved plants ranked by fit with the crops (planned or planted) of the bed's neighbours in a season. Bed numbers and plant ids only (ADR-0007). */
export async function suggestionsFor(bedId: string, season: number) {
  const overview = await neighbourOverview();
  const ids = neighbourIds(overview.pairs, new Set([bedId]));
  const near = overview.beds.filter((b) => ids.has(b.id)).sort((a, b) => a.number.localeCompare(b.number));
  const [plants, companions, rows] = await Promise.all([
    listPlants("approved"),
    listCompanions(),
    near.length ? db.select({ bedId: plantings.bedId, plantId: plantings.plantId }).from(plantings).where(and(inArray(plantings.bedId, near.map((b) => b.id)), eq(plantings.season, season))) : [],
  ]);
  const neighbours = near.map((b) => ({ number: b.number, crops: rows.filter((r) => r.bedId === b.id).map((r) => r.plantId) }));
  return { plants, neighbours, ranked: suggest(plants.map((p) => p.id), neighbours, pairMap(companions)) };
}
