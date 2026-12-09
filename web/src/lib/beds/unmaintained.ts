import { and, eq, gt, isNull, max } from "drizzle-orm";
import { createTransport } from "nodemailer";
import { db } from "@/db";
import { bedAlerts, bedGardeners, beds, fieldEntries, gardenSettings, users } from "@/db/schema";
import { neighbourIds } from "@/lib/map/neighbours";
import { neighbourOverview } from "./neighbours";
import { daysWithoutEntry, parseUnmaintained } from "./unmaintained-days.ts";

const REPEAT_MS = 7 * 864e5; // one reminder or report per sender and bed per week

export async function getUnmaintained() {
  const [row] = await db.select().from(gardenSettings).where(eq(gardenSettings.id, 1));
  return { days: row?.unmaintainedDays ?? 14, months: row?.winterMonths ?? [12, 1, 2] };
}

/** False for invalid input. */
export async function setUnmaintained(daysIn: unknown, monthsIn: unknown) {
  const p = parseUnmaintained(daysIn, monthsIn);
  if (!p) return false;
  await db.insert(gardenSettings).values({ id: 1, unmaintainedDays: p.days, winterMonths: p.months })
    .onConflictDoUpdate({ target: gardenSettings.id, set: { unmaintainedDays: p.days, winterMonths: p.months } });
  return true;
}

/** Active beds that have gardeners, with days since the last field-book entry by anyone (or since the latest assignment). */
export async function bedCounters(now = new Date()) {
  const [{ days, months }, rows, entries] = await Promise.all([
    getUnmaintained(),
    db.select({ id: beds.id, number: beds.number, since: max(bedGardeners.createdAt) }).from(beds).innerJoin(bedGardeners, eq(bedGardeners.bedId, beds.id)).where(eq(beds.active, true)).groupBy(beds.id, beds.number),
    db.select({ bedId: fieldEntries.bedId, last: max(fieldEntries.createdAt) }).from(fieldEntries).groupBy(fieldEntries.bedId),
  ]);
  const last = new Map(entries.map((e) => [e.bedId, e.last]));
  return rows.map((b) => {
    const from = [b.since, last.get(b.id)].filter((d): d is Date => !!d).reduce((a, d) => (d > a ? d : a));
    const n = daysWithoutEntry(from, now, months);
    return { id: b.id, number: b.number, days: n, over: n >= days };
  }).sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
}

/** Counters of the beds next to the given bed. Numbers only, never names (ADR-0007). */
export async function neighbourCounters(bedId: string) {
  const [overview, all] = await Promise.all([neighbourOverview(), bedCounters()]);
  const ids = neighbourIds(overview.pairs, new Set([bedId]));
  return all.filter((b) => ids.has(b.id));
}

/** Result of sending: ok, or why not. */
export async function sendAlert(userId: string, targetId: string, kind: "remind" | "admin") {
  const mine = await db.select({ id: bedGardeners.bedId }).from(bedGardeners).innerJoin(beds, eq(beds.id, bedGardeners.bedId)).where(and(eq(bedGardeners.userId, userId), eq(beds.active, true)));
  const overview = await neighbourOverview();
  if (!neighbourIds(overview.pairs, new Set(mine.map((m) => m.id))).has(targetId) || mine.some((m) => m.id === targetId)) return "forbidden" as const;
  const target = (await bedCounters()).find((b) => b.id === targetId);
  if (!target?.over) return "not-overdue" as const;
  const [recent] = await db.select({ id: bedAlerts.id }).from(bedAlerts)
    .where(and(eq(bedAlerts.bedId, targetId), eq(bedAlerts.kind, kind), eq(bedAlerts.senderId, userId), gt(bedAlerts.createdAt, new Date(Date.now() - REPEAT_MS))));
  if (recent) return "repeat" as const;
  await db.insert(bedAlerts).values({ bedId: targetId, kind, senderId: userId });
  const to = kind === "remind"
    ? (await db.select({ email: users.email }).from(bedGardeners).innerJoin(users, eq(users.id, bedGardeners.userId)).where(eq(bedGardeners.bedId, targetId))).map((u) => u.email)
    : (await db.select({ email: users.email }).from(users).where(eq(users.role, "admin"))).map((u) => u.email);
  await mail(to, kind === "remind"
    ? [`Hriadka: bed ${target.number} is waiting for you / Hriadka: hriadka ${target.number} na vás čaká`, `A neighbour reminds you that bed ${target.number} has had no field-book entry for ${target.days} days.\nSused vám pripomína, že v hriadke ${target.number} nie je záznam už ${target.days} dní.`]
    : [`Hriadka: bed ${target.number} looks unmaintained`, `A neighbour reports that bed ${target.number} has had no field-book entry for ${target.days} days.`]);
  return "ok" as const;
}

// shortcut: mail failure is only logged (the alert row is already saved and shown to the admin); add a retry queue with the notification channels (ADR-0010).
async function mail(to: string[], [subject, text]: [string, string]) {
  if (!to.length || !process.env.EMAIL_SERVER) return;
  try {
    await createTransport(process.env.EMAIL_SERVER).sendMail({ from: process.env.EMAIL_FROM, bcc: to, subject, text });
  } catch (e) {
    console.error("alert mail failed", e);
  }
}

/** Admin: open reports about beds, newest first. */
export async function openReports() {
  return db.select({ id: bedAlerts.id, number: beds.number, createdAt: bedAlerts.createdAt }).from(bedAlerts).innerJoin(beds, eq(beds.id, bedAlerts.bedId))
    .where(and(eq(bedAlerts.kind, "admin"), isNull(bedAlerts.resolvedAt))).orderBy(bedAlerts.createdAt);
}

export async function resolveReport(id: string) {
  await db.update(bedAlerts).set({ resolvedAt: new Date() }).where(and(eq(bedAlerts.id, id), eq(bedAlerts.kind, "admin"), isNull(bedAlerts.resolvedAt)));
}


