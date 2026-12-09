// Apply pending DB migrations once per server start, so `docker compose up` and Vercel need no extra step.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  await import("./migrate");
  // Container cron for the weekly digest: hourly check, on Mondays (UTC) runDigest sends at most once per six days (ADR-0024).
  const { runDigest } = await import("./lib/notify/notify");
  setInterval(() => new Date().getUTCDay() === 1 && runDigest().catch((e) => console.error("digest failed", e)), 3600e3).unref();
  // Hourly: remind the admins of waitlist offers unanswered for 7 days (once per offer, ADR-0031).
  const { remindOverdue, purgeClosed } = await import("./lib/waitlist/offers");
  setInterval(() => remindOverdue().catch((e) => console.error("waitlist reminder failed", e)), 3600e3).unref();
  // Hourly: delete waitlist entries closed more than the retention period ago (ADR-0032).
  setInterval(() => purgeClosed().catch((e) => console.error("waitlist purge failed", e)), 3600e3).unref();
}
