import { and, eq, gt, inArray, ne, or, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { bedGardeners, beds, fieldEntries, gardenSettings, users } from "@/db/schema";
import { shapeDistance } from "@/lib/map/geometry";
import type { Shape } from "@/lib/map/types";
import { channels } from "./channels";
import { inPestRadius, wantsCategory, wantsChannel } from "./prefs.ts";
import { allTemplates, prefsOfMany } from "./store";
import { isLocale, pickTemplate, render, type Locale, type TemplateKey } from "./templates.ts";

const defaultLocale = (): Locale => (isLocale(process.env.DEFAULT_LOCALE) ? process.env.DEFAULT_LOCALE : "sk");

/**
 * Sends a templated message to users on the channels each one enabled. Waitlist reminders go by e-mail only, whatever the
 * user chose (ADR-0010). A failing channel is logged and never blocks the others.
 */
export async function notify(key: Exclude<TemplateKey, "signin" | "waitlistverify" | "waitlist">, userIds: string[], vars: Record<string, string | number> = {}) {
  if (!userIds.length) return;
  const [people, prefs, overrides] = await Promise.all([
    db.select({ id: users.id, email: users.email, locale: users.locale }).from(users).where(inArray(users.id, userIds)),
    prefsOfMany(userIds),
    allTemplates(),
  ]);
  for (const u of people) {
    const p = prefs.get(u.id)!;
    if (!wantsCategory(key, p.categories)) continue;
    const t = pickTemplate(key, isLocale(u.locale) ? u.locale : defaultLocale(), overrides);
    const message = { subject: render(t.subject, vars), body: render(t.body, vars) };
    for (const c of channels) {
      if (!c.available() || !wantsChannel(key, c.id, p.channels)) continue;
      await c.send(u, message).catch((e) => console.error(`${c.id} notification failed`, e));
    }
  }
}

/** Gardeners (not the reporter) of beds within their own pest radius of the reported bed. Bed numbers only, no names (ADR-0007). */
export async function reportPest(bedId: string, authorId: string) {
  const [source] = await db.select({ number: beds.number, shape: beds.shape }).from(beds).where(eq(beds.id, bedId));
  if (source) await alertPest(source.shape, authorId, { bed: source.number });
}

/**
 * Pest alert from a shape (bed or map point as a zero-radius circle): gardeners within their own radius, or everybody
 * but the reporter when `source` is null (garden-wide, ADR-0028). `vars.bed` is the bed number to show; for a point the nearest bed.
 */
export async function alertPest(source: Shape | null, authorId: string, vars: { bed?: string; title?: string }) {
  if (!source) {
    const all = await db.select({ id: users.id }).from(users).where(ne(users.id, authorId));
    return notify("pestgarden", all.map((u) => u.id), { bed: "", title: vars.title ?? "" });
  }
  const rows = await db.select({ id: beds.id, number: beds.number, shape: beds.shape, userId: bedGardeners.userId }).from(beds)
    .innerJoin(bedGardeners, eq(bedGardeners.bedId, beds.id)).where(and(eq(beds.active, true), ne(bedGardeners.userId, authorId)));
  const nearest = new Map<string, number>();
  for (const r of rows) nearest.set(r.userId, Math.min(nearest.get(r.userId) ?? Infinity, shapeDistance(source, r.shape)));
  const prefs = await prefsOfMany([...nearest.keys()]);
  const ids = [...nearest].filter(([id, d]) => inPestRadius(d, prefs.get(id)!.pestRadiusM)).map(([id]) => id);
  await notify("pest", ids, { bed: vars.bed ?? "", title: vars.title ?? "" });
}

const DAY_MS = 864e5;

/**
 * Weekly digest: for each gardener, the field-book entries others wrote in their beds during the last week.
 * At most once per six days (atomic claim), so the in-process timer (Mondays) and an external cron may both call it. Returns the number of gardeners that had something to read.
 */
export async function runDigest(now = new Date()) {
  await db.insert(gardenSettings).values({ id: 1 }).onConflictDoNothing();
  const claimed = await db.update(gardenSettings).set({ lastDigestAt: now })
    .where(and(eq(gardenSettings.id, 1), or(isNull(gardenSettings.lastDigestAt), lt(gardenSettings.lastDigestAt, new Date(now.getTime() - 6 * DAY_MS))))).returning({ id: gardenSettings.id });
  if (!claimed.length) return 0;
  const rows = await db.select({ userId: bedGardeners.userId, number: beds.number, n: sql<number>`count(*)::int` }).from(fieldEntries)
    .innerJoin(bedGardeners, eq(bedGardeners.bedId, fieldEntries.bedId)).innerJoin(beds, eq(beds.id, fieldEntries.bedId))
    .where(and(gt(fieldEntries.createdAt, new Date(now.getTime() - 7 * DAY_MS)), or(isNull(fieldEntries.authorId), ne(fieldEntries.authorId, bedGardeners.userId))))
    .groupBy(bedGardeners.userId, beds.number);
  const per = new Map<string, { count: number; beds: string[] }>();
  for (const r of rows) {
    const e = per.get(r.userId) ?? { count: 0, beds: [] };
    e.count += r.n;
    e.beds.push(r.number);
    per.set(r.userId, e);
  }
  for (const [id, e] of per) await notify("digest", [id], { count: e.count, beds: e.beds.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(", ") });
  return per.size;
}
