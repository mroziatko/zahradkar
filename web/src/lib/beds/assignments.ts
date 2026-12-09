import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bedGardeners, beds, users } from "@/db/schema";

/** Admin view: active beds, all people and who tends what. Names are fine here, only admins call it (ADR-0007). */
export async function assignmentOverview() {
  const [bedRows, people, links] = await Promise.all([
    db.select({ id: beds.id, number: beds.number }).from(beds).where(eq(beds.active, true)).orderBy(asc(beds.number)),
    db.select({ id: users.id, email: users.email, role: users.role }).from(users).orderBy(asc(users.email)),
    db.select({ bedId: bedGardeners.bedId, userId: bedGardeners.userId }).from(bedGardeners),
  ]);
  const active = new Set(bedRows.map((b) => b.id));
  return { beds: bedRows, people, links: links.filter((l) => active.has(l.bedId)) };
}

/** Returns false when the bed is not an active (published) bed or the user does not exist. */
export async function assign(bedId: string, userId: string) {
  const [bed] = await db.select({ id: beds.id }).from(beds).where(and(eq(beds.id, bedId), eq(beds.active, true)));
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
  if (!bed || !user) return false;
  await db.insert(bedGardeners).values({ bedId, userId }).onConflictDoNothing();
  return true;
}

export async function unassign(bedId: string, userId: string) {
  await db.delete(bedGardeners).where(and(eq(bedGardeners.bedId, bedId), eq(bedGardeners.userId, userId)));
}
