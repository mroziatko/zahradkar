import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plantings, plants } from "@/db/schema";

import { parsePlanting } from "./planting-parse.ts";

/** Plantings of a bed with plant names; only this and next season matter to the bed screen. */
export const plantingsOf = (bedId: string) =>
  db.select({ id: plantings.id, sectionId: plantings.sectionId, season: plantings.season, status: plantings.status, latin: plants.latin, nameSk: plants.nameSk, nameEn: plants.nameEn })
    .from(plantings).innerJoin(plants, eq(plants.id, plantings.plantId)).where(eq(plantings.bedId, bedId)).orderBy(asc(plantings.season), asc(plants.latin));

/** False when the plant does not exist or is not approved (proposals are not offered yet). */
export async function addPlanting(bedId: string, p: NonNullable<ReturnType<typeof parsePlanting>>) {
  const [plant] = await db.select({ status: plants.status }).from(plants).where(eq(plants.id, p.plantId));
  if (plant?.status !== "approved") return false;
  await db.insert(plantings).values({ bedId, ...p });
  return true;
}

/** A plan becomes planted; only this season's plans can (the field-book "Planting" entry will call this too, ADR-0009). */
export async function confirmPlanting(bedId: string, id: string, year: number, tx: Pick<typeof db, "update"> = db) {
  const rows = await tx.update(plantings).set({ status: "planted" })
    .where(and(eq(plantings.id, id), eq(plantings.bedId, bedId), eq(plantings.season, year))).returning({ id: plantings.id });
  return rows.length > 0;
}

export async function removePlanting(bedId: string, id: string) {
  return (await db.delete(plantings).where(and(eq(plantings.id, id), eq(plantings.bedId, bedId))).returning({ id: plantings.id })).length > 0;
}
