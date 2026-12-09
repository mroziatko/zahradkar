import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { gardenSettings, notificationPrefs, notificationTemplates, pushSubscriptions, users } from "@/db/schema";
import { isLocale, isTemplateKey, type Locale } from "./templates.ts";
import { isPushEndpoint, type Prefs } from "./prefs.ts";

export async function getDefaults(): Promise<Prefs> {
  const [r] = await db.select().from(gardenSettings).where(eq(gardenSettings.id, 1));
  return { categories: r?.defaultCategories ?? ["pest", "task", "pinned", "digest"], channels: r?.defaultChannels ?? ["email", "push"], pestRadiusM: r?.defaultPestRadiusM ?? 5 };
}

export async function setDefaults(p: Prefs) {
  const v = { defaultCategories: p.categories, defaultChannels: p.channels, defaultPestRadiusM: p.pestRadiusM };
  await db.insert(gardenSettings).values({ id: 1, ...v }).onConflictDoUpdate({ target: gardenSettings.id, set: v });
}

/** The user's own choices, or the garden defaults when they never saved any. */
export async function prefsOf(userId: string): Promise<Prefs> {
  const [r] = await db.select().from(notificationPrefs).where(eq(notificationPrefs.userId, userId));
  return r ? { categories: r.categories, channels: r.channels, pestRadiusM: r.pestRadiusM } : getDefaults();
}

/** Prefs for many users in one go (defaults filled in). */
export async function prefsOfMany(ids: string[]) {
  if (!ids.length) return new Map<string, Prefs>();
  const [defaults, rows] = await Promise.all([getDefaults(), db.select().from(notificationPrefs).where(inArray(notificationPrefs.userId, ids))]);
  const own = new Map(rows.map((r) => [r.userId, { categories: r.categories, channels: r.channels, pestRadiusM: r.pestRadiusM }]));
  return new Map(ids.map((id) => [id, own.get(id) ?? defaults]));
}

export async function savePrefs(userId: string, p: Prefs, locale: Locale) {
  await db.insert(notificationPrefs).values({ userId, ...p }).onConflictDoUpdate({ target: notificationPrefs.userId, set: p });
  await db.update(users).set({ locale }).where(eq(users.id, userId));
}

export const allTemplates = () => db.select().from(notificationTemplates);

/** Saves an override; empty subject and body remove it (back to the built-in text). False for unknown key or language. */
export async function saveTemplate(key: unknown, locale: unknown, subject: string, body: string) {
  if (!isTemplateKey(key) || !isLocale(locale)) return false;
  if ((key === "signin" || key === "waitlistverify" || key === "waitlist") && (subject.trim() || body.trim()) && !body.includes("{url}")) return false;
  if (!subject.trim() && !body.trim()) await db.delete(notificationTemplates).where(and(eq(notificationTemplates.key, key), eq(notificationTemplates.locale, locale)));
  else await db.insert(notificationTemplates).values({ key, locale, subject, body }).onConflictDoUpdate({ target: [notificationTemplates.key, notificationTemplates.locale], set: { subject, body } });
  return true;
}

export async function addSubscription(userId: string, s: { endpoint: unknown; p256dh: unknown; auth: unknown }) {
  if (typeof s.endpoint !== "string" || typeof s.p256dh !== "string" || typeof s.auth !== "string" || !isPushEndpoint(s.endpoint)) return false;
  await db.insert(pushSubscriptions).values({ endpoint: s.endpoint, userId, p256dh: s.p256dh, auth: s.auth }).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, p256dh: s.p256dh, auth: s.auth } });
  return true;
}

export async function removeSubscription(userId: string, endpoint: string) {
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId)));
}

export async function hasSubscription(userId: string) {
  const [r] = await db.select({ e: pushSubscriptions.endpoint }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).limit(1);
  return !!r;
}
