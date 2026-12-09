import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { plantCompanions, plants } from "@/db/schema";
import { orderPair, type PlantInput, type Relation } from "./parse.ts";
import { SEED_COMPANIONS, SEED_PLANTS } from "./seed.ts";

export const listPlants = (status?: "approved" | "proposed") =>
  db.select().from(plants).where(status ? eq(plants.status, status) : undefined).orderBy(asc(plants.latin));

export const getPlant = async (id: string) => (await db.select().from(plants).where(eq(plants.id, id)))[0];

export const listCompanions = () => db.select().from(plantCompanions);

/** Returns false when the Latin name already exists (case-insensitive). */
export async function addPlant(p: PlantInput, status: "approved" | "proposed", proposedBy: string | null) {
  const rows = await db.insert(plants).values({ ...p, status, proposedBy }).onConflictDoNothing().returning({ id: plants.id });
  return rows.length > 0;
}

export async function updatePlant(id: string, p: PlantInput) {
  try {
    return (await db.update(plants).set(p).where(eq(plants.id, id)).returning({ id: plants.id })).length > 0;
  } catch (e) {
    const x = e as { code?: string; cause?: { code?: string } };
    if ((x.cause?.code ?? x.code) === "23505") return false; // unique Latin name clash
    throw e;
  }
}

export const approvePlant = (id: string) => db.update(plants).set({ status: "approved" }).where(eq(plants.id, id));
export const deletePlant = (id: string) => db.delete(plants).where(eq(plants.id, id));

/** Both plants must exist and differ; sets or replaces the relation. */
export async function setCompanion(a: string, b: string, relation: Relation) {
  if (a === b) return false;
  const [x, y] = orderPair(a, b);
  const found = await db.select({ id: plants.id }).from(plants).where(sql`${plants.id} in (${x}, ${y})`);
  if (found.length !== 2) return false;
  await db.insert(plantCompanions).values({ plantA: x, plantB: y, relation })
    .onConflictDoUpdate({ target: [plantCompanions.plantA, plantCompanions.plantB], set: { relation } });
  return true;
}

export async function removeCompanion(a: string, b: string) {
  const [x, y] = orderPair(a, b);
  await db.delete(plantCompanions).where(and(eq(plantCompanions.plantA, x), eq(plantCompanions.plantB, y)));
}

/** Inserts the starter list on an empty database; later runs change nothing, so admin edits survive. */
export async function seedPlants() {
  await db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(plants);
    if (n > 0) return;
    const rows = await tx.insert(plants).values(SEED_PLANTS.map(([latin, nameSk, nameEn, sowMonths, plantMonths]) => ({ latin, nameSk, nameEn, sowMonths, plantMonths, status: "approved" as const }))).onConflictDoNothing().returning({ id: plants.id, latin: plants.latin });
    const id = new Map(rows.map((r) => [r.latin, r.id]));
    const pairs = SEED_COMPANIONS.filter(([a, b]) => id.has(a) && id.has(b)).map(([a, b, relation]) => { const [plantA, plantB] = orderPair(id.get(a)!, id.get(b)!); return { plantA, plantB, relation }; });
    if (pairs.length) await tx.insert(plantCompanions).values(pairs).onConflictDoNothing();
  });
}
