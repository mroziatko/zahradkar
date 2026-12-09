export const PREFERENCES = ["raised", "ground", "shared", "any"] as const;
export type Preference = (typeof PREFERENCES)[number];
export type Application = { name: string; email: string; preference: Preference; note: string };

/** Validates the public form. `null` means "invalid"; a filled honeypot is reported as "bot" so the caller can pretend success. */
export function parseApplication(f: FormData): Application | "bot" | null {
  if (String(f.get("website") ?? "") !== "") return "bot";
  const name = String(f.get("name") ?? "").trim();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const preference = String(f.get("preference") ?? "");
  const note = String(f.get("note") ?? "").trim();
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (!(PREFERENCES as readonly string[]).includes(preference) || note.length > 1000 || f.get("consent") !== "on") return null;
  return { name, email, preference: preference as Preference, note };
}

/** Fixed-window counter per key; `hit` returns false once `max` calls happened within `windowMs`. */
export function rateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
  const seen = new Map<string, { n: number; reset: number }>();
  return (key: string) => {
    const t = now();
    for (const [k, v] of seen) if (v.reset <= t) seen.delete(k);
    const e = seen.get(key) ?? { n: 0, reset: t + windowMs };
    e.n++;
    seen.set(key, e);
    return e.n <= max;
  };
}

export const OFFER_REMINDER_DAYS = 7;

/** An offer unanswered for 7 days makes the admin get a reminder; nothing is passed on automatically (ADR-0011). */
export const offerOverdue = (offeredAt: Date, now: Date) => now.getTime() - offeredAt.getTime() >= OFFER_REMINDER_DAYS * 864e5;

/** Months a closed waitlist entry is kept (env WAITLIST_RETENTION_MONTHS, default 12, ADR-0032). */
export const retentionMonths = (env: string | undefined) => (/^\d+$/.test(env ?? "") && Number(env) > 0 ? Number(env) : 12);

/** Entries closed before this moment are due for deletion. */
export function retentionCutoff(now: Date, months: number) {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}
