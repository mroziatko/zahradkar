// Categories a gardener can switch, channels, and the pest radius (ADR-0024). Pure helpers; storage is in store.ts.
export const CATEGORIES = ["pest", "task", "pinned", "digest"] as const;
export const CHANNEL_IDS = ["email", "push"] as const;
export const MAX_RADIUS_M = 1000;

export type Prefs = { categories: string[]; channels: string[]; pestRadiusM: number };

/** Keeps only known values; null for a radius that is not a number in 0..MAX_RADIUS_M (0 = whole garden). */
export function parsePrefs(categories: unknown[], channels: unknown[], radius: unknown): Prefs | null {
  const r = typeof radius === "string" && radius.trim() === "" ? NaN : Number(radius);
  if (!Number.isFinite(r) || r < 0 || r > MAX_RADIUS_M) return null;
  return {
    categories: CATEGORIES.filter((c) => categories.includes(c)),
    channels: CHANNEL_IDS.filter((c) => channels.includes(c)),
    pestRadiusM: r,
  };
}

/** Does a pest `distM` metres away fall inside the user's radius? */
export const inPestRadius = (distM: number, radiusM: number) => radiusM === 0 || distM <= radiusM;

/** Waitlist messages ignore the category switch (ADR-0010); garden-wide pest alerts follow the "pest" switch. */
export const wantsCategory = (key: string, categories: string[]) => key.startsWith("waitlist") || categories.includes(key === "pestgarden" ? "pest" : key);

/** Waitlist offers go by e-mail only, whatever channels the user chose (ADR-0010). */
export const wantsChannel = (key: string, channelId: string, channels: string[]) => (key.startsWith("waitlist") ? channelId === "email" : channels.includes(channelId));

/** Only the big browser push services; stops a gardener from making the server call an internal URL (SSRF). */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)?push\.services\.mozilla\.com$/, /^[a-z0-9.-]+\.notify\.windows\.com$/, /^([a-z0-9-]+\.)?push\.apple\.com$/];
export function isPushEndpoint(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && !u.password && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}
