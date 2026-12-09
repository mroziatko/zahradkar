import { and, asc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { bedGardeners, bedSections, beds, plantings } from "@/db/schema";
import { area } from "@/lib/map/geometry";
import { validateSections, type Section } from "@/lib/map/sections";
import type { Shape } from "@/lib/map/types";

/** The bed when the user may edit it (a co-gardener or an admin), else null. Co-gardeners have equal rights (ADR-0009). */
export async function editableBed(userId: string, isAdmin: boolean, bedId: string) {
  const [bed] = await db.select().from(beds).where(and(eq(beds.id, bedId), eq(beds.active, true)));
  if (!bed) return null;
  if (!isAdmin) {
    const [link] = await db.select().from(bedGardeners).where(and(eq(bedGardeners.bedId, bedId), eq(bedGardeners.userId, userId)));
    if (!link) return null;
  }
  return bed;
}

/** Sections in letter order; a bed never split has one section: the whole bed. */
export async function sectionsOf(bed: { id: string; shape: Shape }): Promise<Section[]> {
  const rows = await db.select().from(bedSections).where(eq(bedSections.bedId, bed.id)).orderBy(asc(bedSections.position));
  if (rows.length) return rows.map((r) => ({ id: r.id, shape: r.shape }));
  return [{ id: `${bed.id}-whole`.slice(0, 64), shape: bed.shape as Section["shape"] }];
}

export class InvalidSections extends Error {}

/** Replaces all sections of a bed. Last write wins; co-gardeners are equals and the list is small. */
export async function saveSections(bed: { id: string; shape: Shape }, input: unknown) {
  const errors = validateSections(input, bed.shape);
  if (errors.length) throw new InvalidSections(errors.join("; "));
  const list = input as Section[];
  await db.transaction(async (tx) => {
    await tx.delete(bedSections).where(eq(bedSections.bedId, bed.id));
    await tx.insert(bedSections).values(list.map((s, position) => ({ id: s.id, bedId: bed.id, position, shape: s.shape, areaM2: area(s.shape) })));
    // Plantings of a deleted section go with it (ADR-0020).
    await tx.delete(plantings).where(and(eq(plantings.bedId, bed.id), notInArray(plantings.sectionId, list.map((s) => s.id))));
  });
}
