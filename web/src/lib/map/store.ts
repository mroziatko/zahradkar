import { isDeepStrictEqual } from "node:util";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bedSections, beds, gardenMap, plantings } from "@/db/schema";
import { area } from "./geometry.ts";
import { emptyMap, type GardenMap } from "./types.ts";
import { parseMap } from "./validate.ts";

export async function getMapRow() {
  const row = await db.query.gardenMap.findFirst({ where: eq(gardenMap.id, 1) });
  return row ?? { id: 1, draft: emptyMap(), published: null, updatedAt: new Date(0), publishedAt: null };
}

export class ConflictError extends Error {}

/**
 * Saves the admin's draft. `baseUpdatedAt` is the version the editor loaded; if someone saved since,
 * the save is refused instead of silently overwriting their work.
 */
export async function saveDraft(input: unknown, baseUpdatedAt: string) {
  const draft = parseMap(input);
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(gardenMap).where(eq(gardenMap.id, 1)).for("update");
    if (row && row.updatedAt.toISOString() !== baseUpdatedAt) throw new ConflictError("The map was changed by someone else");
    const now = new Date();
    await tx.insert(gardenMap).values({ id: 1, draft, updatedAt: now })
      .onConflictDoUpdate({ target: gardenMap.id, set: { draft, updatedAt: now } });
    return now;
  });
}

/** Publishes the draft: gardeners now see it, and the bed table follows the map. */
export async function publish() {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(gardenMap).where(eq(gardenMap.id, 1)).for("update");
    if (!row) throw new Error("Nothing to publish");
    const map: GardenMap = parseMap(row.draft);
    const mapBeds = map.features.filter((f) => f.type === "bed");

    // Sections lie on the old shape; once a bed is redrawn they would float off it, so they start over (ADR-0019).
    const old = new Map<string, unknown>((await tx.select({ id: beds.id, shape: beds.shape }).from(beds)).map((b) => [b.id, b.shape]));
    const changed = mapBeds.filter((b) => old.has(b.id) && !isDeepStrictEqual(old.get(b.id), b.shape)).map((b) => b.id);
    if (changed.length) {
      await tx.delete(plantings).where(inArray(plantings.bedId, changed));
      await tx.delete(bedSections).where(inArray(bedSections.bedId, changed));
    }

    // Deactivate all, then re-activate the map's beds: a number moved between beds can't collide on the unique index,
    // and beds no longer on the map stay inactive with their history.
    await tx.update(beds).set({ active: false });
    for (const b of mapBeds) {
      const values = { number: b.bed!.number.toUpperCase(), kind: b.bed!.kind, shape: b.shape, areaM2: area(b.shape), active: true, updatedAt: new Date() };
      await tx.insert(beds).values({ id: b.id, ...values }).onConflictDoUpdate({ target: beds.id, set: values });
    }
    const now = new Date();
    await tx.update(gardenMap).set({ published: map, publishedAt: now }).where(eq(gardenMap.id, 1));
    return { publishedAt: now, beds: mapBeds.length };
  });
}
