/** Days from `last` to `now` (whole UTC days) that do not fall in a winter month (1-12). Winter pauses the counter (ADR-0023). */
export function daysWithoutEntry(last: Date, now: Date, winter: number[]) {
  let n = 0;
  const d = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let t = d; t < end; t += 864e5) if (!winter.includes(new Date(t).getUTCMonth() + 1)) n++;
  return n;
}

/** Admin input: a day count 1-365 and distinct months 1-12; null when invalid. */
export function parseUnmaintained(days: unknown, months: unknown) {
  if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > 365) return null;
  if (!Array.isArray(months) || months.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) return null;
  return { days, months: [...new Set(months as number[])].sort((a, b) => a - b) };
}
