import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bedGardeners, beds } from "@/db/schema";
import { getMapRow } from "@/lib/map/store";
import { neighbourIds } from "@/lib/map/neighbours";
import { neighbourOverview } from "./neighbours";

/** Published map plus the user's bed ids and their neighbours' ids. Bed numbers only, never names (ADR-0007, ADR-0017). */
export async function gardenerMap(userId: string) {
  const [row, mine, overview] = await Promise.all([
    getMapRow(),
    db.select({ id: bedGardeners.bedId }).from(bedGardeners).innerJoin(beds, eq(beds.id, bedGardeners.bedId)).where(and(eq(bedGardeners.userId, userId), eq(beds.active, true))),
    neighbourOverview(),
  ]);
  const mineIds = new Set(mine.map((m) => m.id));
  return { map: row.published, mine: mineIds, neighbours: neighbourIds(overview.pairs, mineIds) };
}

/** A bed the user tends (admins may open any) with its neighbours' numbers; null when not allowed or unknown. */
export async function bedFor(userId: string, isAdmin: boolean, bedId: string) {
  const [bed] = await db.select().from(beds).where(and(eq(beds.id, bedId), eq(beds.active, true)));
  if (!bed) return null;
  const [link] = await db.select().from(bedGardeners).where(and(eq(bedGardeners.bedId, bedId), eq(bedGardeners.userId, userId)));
  if (!link && !isAdmin) return null;
  const overview = await neighbourOverview();
  const ids = neighbourIds(overview.pairs, new Set([bedId]));
  return { bed, mine: !!link, neighbours: overview.beds.filter((b) => ids.has(b.id)).map((b) => b.number).sort() };
}
