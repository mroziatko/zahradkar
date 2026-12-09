import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, isNull, lt, notExists, sql } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { db } from "@/db";
import { bedGardeners, beds, users, waitlist } from "@/db/schema";
import { notify } from "@/lib/notify/notify";
import { isLocale } from "@/lib/notify/templates.ts";
import { OFFER_REMINDER_DAYS, retentionCutoff, retentionMonths } from "./parse.ts";
import { sendTemplated, sha } from "./waitlist";

/** Whole list in queue order (oldest first), with the offered bed's number. Admin only: applicants' names are shown here (ADR-0007 covers gardeners). */
export const queue = () => db.select({ id: waitlist.id, name: waitlist.name, email: waitlist.email, preference: waitlist.preference, note: waitlist.note, createdAt: waitlist.createdAt, verifiedAt: waitlist.verifiedAt, offeredAt: waitlist.offeredAt, bed: beds.number })
  .from(waitlist).leftJoin(beds, eq(beds.id, waitlist.offerBedId)).where(isNull(waitlist.closedAt)).orderBy(asc(waitlist.createdAt));

/** Active beds nobody tends and no open offer points at. */
export const freeBeds = () => db.select({ id: beds.id, number: beds.number }).from(beds).where(and(
  eq(beds.active, true),
  notExists(db.select({ x: sql`1` }).from(bedGardeners).where(eq(bedGardeners.bedId, beds.id))),
  notExists(db.select({ x: sql`1` }).from(waitlist).where(eq(waitlist.offerBedId, beds.id))),
)).orderBy(asc(beds.number));

/** Offers a free bed to a verified applicant without an open offer and mails the one-click link. False when any of that does not hold. */
export async function offer(id: string, bedId: string, origin: string) {
  if (!(await freeBeds()).some((b) => b.id === bedId)) return false;
  const token = randomBytes(32).toString("base64url");
  // The unique index on offer_bed_id makes a concurrent second offer for the same bed fail here.
  const rows = await db.update(waitlist).set({ offerBedId: bedId, offerTokenHash: sha(token), offeredAt: new Date(), reminderAt: null })
    .where(and(eq(waitlist.id, id), isNotNull(waitlist.verifiedAt), isNull(waitlist.offerBedId), isNull(waitlist.closedAt))).returning({ email: waitlist.email }).catch((e) => {
      if ((e?.cause ?? e)?.code === "23505") return [];
      throw e;
    });
  if (!rows.length) return false;
  const [bed] = await db.select({ number: beds.number }).from(beds).where(eq(beds.id, bedId));
  if (await sendTemplated("waitlist", rows[0].email, { bed: bed.number, url: `${origin}/waitlist/accept?token=${token}` })) return true;
  await withdraw(id); // mail failed: free the bed so the admin can retry
  return false;
}

/** Withdraws an open offer so the bed is free again; the applicant keeps their place. */
export const withdraw = (id: string) => db.update(waitlist).set({ offerBedId: null, offerTokenHash: null, offeredAt: null, reminderAt: null }).where(eq(waitlist.id, id));

const closed = (now = new Date()) => ({ closedAt: now, offerBedId: null, offerTokenHash: null, offeredAt: null, reminderAt: null });

/** Closes an entry (applicant withdrew consent, or admin cleans up): off the list now, deleted after the retention period (ADR-0032). */
export const remove = (id: string) => db.update(waitlist).set(closed()).where(and(eq(waitlist.id, id), isNull(waitlist.closedAt)));

/** Deletes entries closed more than the retention period ago (WAITLIST_RETENTION_MONTHS, default 12). Returns how many. */
export async function purgeClosed(now = new Date()) {
  const rows = await db.delete(waitlist).where(and(isNotNull(waitlist.closedAt), lt(waitlist.closedAt, retentionCutoff(now, retentionMonths(process.env.WAITLIST_RETENTION_MONTHS))))).returning({ id: waitlist.id });
  return rows.length;
}

/** One click: creates the account (or reuses one with this e-mail), assigns the bed and closes the entry (data deleted after the retention period). False for an unknown or stale link. */
export async function accept(token: string) {
  const locale = await getLocale().then((l) => (isLocale(l) ? l : null)).catch(() => null);
  return db.transaction(async (tx) => {
    const [w] = await tx.select().from(waitlist).where(eq(waitlist.offerTokenHash, sha(token))).for("update");
    if (!w?.offerBedId) return false;
    const [bed] = await tx.select({ id: beds.id }).from(beds).where(and(eq(beds.id, w.offerBedId), eq(beds.active, true)));
    if (!bed) return false;
    await tx.insert(users).values({ email: w.email, locale }).onConflictDoNothing();
    const [u] = await tx.select({ id: users.id }).from(users).where(eq(users.email, w.email));
    await tx.insert(bedGardeners).values({ bedId: bed.id, userId: u.id }).onConflictDoNothing();
    await tx.update(waitlist).set(closed()).where(eq(waitlist.id, w.id));
    return true;
  });
}

/** Reminds the admins once per offer that has waited 7 days; the offer stays open (ADR-0011). Returns the number of offers reminded about. */
export async function remindOverdue(now = new Date()) {
  const rows = await db.update(waitlist).set({ reminderAt: now })
    .where(and(isNotNull(waitlist.offeredAt), isNull(waitlist.reminderAt), lt(waitlist.offeredAt, new Date(now.getTime() - OFFER_REMINDER_DAYS * 864e5)))).returning({ id: waitlist.id });
  if (!rows.length) return 0;
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  try {
    await notify("waitlistreminder", admins.map((a) => a.id), { count: rows.length });
  } catch (e) {
    await db.update(waitlist).set({ reminderAt: null }).where(inArray(waitlist.id, rows.map((r) => r.id))); // retry on the next run
    throw e;
  }
  return rows.length;
}
