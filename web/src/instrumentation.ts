// Apply pending DB migrations once per server start, so `docker compose up` and Vercel need no extra step.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./migrate");
}
