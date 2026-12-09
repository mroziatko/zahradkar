export const RECURRENCES = ["daily", "weekly", "monthly", "seasonal"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

const p2 = (n: number) => String(n).padStart(2, "0");

/** Key of the occurrence a date falls in (UTC). Seasons are meteorological; December belongs to the winter that starts it. */
export function periodKey(r: Recurrence, d: Date): string {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  if (r === "daily") return `${y}-${p2(m)}-${p2(d.getUTCDate())}`;
  if (r === "monthly") return `${y}-${p2(m)}`;
  if (r === "seasonal") {
    const s = m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter";
    return `${m <= 2 ? y - 1 : y}-${s}`;
  }
  // ISO week: the week belongs to the year of its Thursday.
  const t = new Date(Date.UTC(y, m - 1, d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${p2(week)}`;
}
