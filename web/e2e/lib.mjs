// Helpers for end-to-end tests against a live stack (`docker compose up`).
import assert from "node:assert/strict";
import postgres from "postgres";

export const APP = process.env.APP_URL ?? "http://localhost:3000";
export const MAIL = process.env.MAILPIT_URL ?? "http://localhost:8025";
export const sql = () => postgres(process.env.E2E_DATABASE_URL ?? "postgres://hriadka:hriadka@localhost:5432/hriadka", { onnotice: () => {} });

/** fetch with a cookie jar and no automatic redirects. */
export function jar() {
  const c = new Map();
  return {
    async fetch(url, opts = {}) {
      const cookie = [opts.headers?.cookie, ...[...c].map(([k, v]) => `${k}=${v}`)].filter(Boolean).join("; ");
      const res = await fetch(url.startsWith("http") ? url : APP + url, { ...opts, redirect: "manual", headers: { ...(opts.headers || {}), cookie } });
      for (const s of res.headers.getSetCookie()) { const [kv] = s.split(";"); const i = kv.indexOf("="); c.set(kv.slice(0, i), kv.slice(i + 1)); }
      return res;
    },
  };
}

export async function requestLink(j, email) {
  const { csrfToken } = await (await j.fetch(`/api/auth/csrf`)).json();
  const res = await j.fetch(`/api/auth/signin/nodemailer`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrfToken, email, callbackUrl: "/" }) });
  return res.headers.get("location");
}

async function latestLinkFor(email) {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 300));
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)).json();
    if (list.messages?.length) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${list.messages[0].ID}`)).json();
      await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE", body: JSON.stringify({ IDs: [list.messages[0].ID] }) });
      return msg.Text.match(/https?:\/\/\S+callback\/nodemailer\S+/)[0];
    }
  }
  assert.fail(`no mail for ${email}`);
}

export async function invite(email, role = "gardener") {
  const db = sql();
  await db`insert into "user"(id, email, role) values (gen_random_uuid()::text, ${email}, ${role}) on conflict (email) do update set role = ${role}`;
  await db.end();
}

/** Signs in through the e-mail link and returns a cookie jar holding the session. */
export async function signInAs(email) {
  const j = jar();
  const loc = await requestLink(j, email);
  assert.match(loc, /verify-request/, `expected verify-request, got ${loc}`);
  assert.equal((await j.fetch(loc)).headers.get("location"), "/login?provider=nodemailer&type=email");
  const res = await j.fetch(await latestLinkFor(email));
  assert.equal(res.status, 302);
  return j;
}

export const admin = () => signInAs(process.env.E2E_ADMIN_EMAIL ?? "admin@hriadka.local");
export async function gardener(email = "eva@example.com") {
  await invite(email);
  return signInAs(email);
}
