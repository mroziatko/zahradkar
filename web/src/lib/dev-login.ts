// Local test sign-in without e-mail (ADR-0034). Only on an http://localhost AUTH_URL, so a
// production copy of docker-compose.yml that keeps DEV_LOGIN=true still cannot use it.
export function devLoginEnabled(env: Record<string, string | undefined> = process.env) {
  if (env.DEV_LOGIN !== "true") return false;
  try {
    const url = new URL(env.AUTH_URL ?? "");
    return url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  } catch {
    return false;
  }
}

// Created as gardeners on first local test sign-in, so there is something to test with right away.
export const devTestGardeners = ["gardener1@hriadka.local", "gardener2@hriadka.local"];
