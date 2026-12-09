// End-to-end smoke test: magic-link sign-in through Mailpit, role, invite-only, people page.
import assert from "node:assert/strict";
// Run against a live stack: `docker compose up`, then `npm run e2e` in web/.
import postgres from "postgres";
const APP = process.env.APP_URL ?? "http://localhost:3000", MAIL = process.env.MAILPIT_URL ?? "http://localhost:8025";
const DB = process.env.E2E_DATABASE_URL ?? "postgres://hriadka:hriadka@localhost:5432/hriadka";

function jar() {
  const c = new Map();
  return {
    async fetch(url, opts = {}) {
      const res = await fetch(url, { ...opts, redirect: "manual", headers: { ...(opts.headers || {}), cookie: [...c].map(([k, v]) => `${k}=${v}`).join("; ") } });
      for (const s of res.headers.getSetCookie()) { const [kv] = s.split(";"); const i = kv.indexOf("="); c.set(kv.slice(0, i), kv.slice(i + 1)); }
      return res;
    },
  };
}

async function requestLink(j, email) {
  const { csrfToken } = await (await j.fetch(`${APP}/api/auth/csrf`)).json();
  const res = await j.fetch(`${APP}/api/auth/signin/nodemailer`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrfToken, email, callbackUrl: "/" }) });
  return res.headers.get("location");
}

async function latestLinkFor(email) {
  await new Promise((r) => setTimeout(r, 800));
  const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)).json();
  assert.ok(list.messages?.length, `no mail for ${email}`);
  const msg = await (await fetch(`${MAIL}/api/v1/message/${list.messages[0].ID}`)).json();
  return msg.Text.match(/https?:\/\/\S+callback\/nodemailer\S+/)[0];
}

async function signInAs(email) {
  const j = jar();
  const loc = await requestLink(j, email);
  assert.match(loc, /verify-request/, `expected verify-request, got ${loc}`);
  assert.equal((await j.fetch(loc)).headers.get("location"), "/login?provider=nodemailer&type=email");
  const res = await j.fetch(await latestLinkFor(email));
  assert.equal(res.status, 302);
  return j;
}

await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });

// 1. Unknown e-mail is refused (invite-only).
const loc = await requestLink(jar(), "stranger@example.com");
assert.match(loc, /error=AccessDenied/, `stranger should be refused, got ${loc}`);

// 2. ADMIN_EMAIL signs in and becomes admin.
const admin = await signInAs("admin@hriadka.local");
const home = await (await admin.fetch(`${APP}/`)).text();
assert.match(home, /admin@hriadka\.local/);
assert.match(home, /správca/);
const people = await admin.fetch(`${APP}/admin/people`);
assert.equal(people.status, 200);

// 3. Invite a gardener (as the People page does), then sign in as them.
const sql = postgres(DB);
await sql`insert into "user"(id, email, role) values (gen_random_uuid()::text, 'eva@example.com', 'gardener') on conflict do nothing`;
await sql.end();
const eva = await signInAs("eva@example.com");
const evaHome = await (await eva.fetch(`${APP}/`)).text();
assert.match(evaHome, /záhradkár/);
const evaPeople = await eva.fetch(`${APP}/admin/people`);
assert.ok([302, 303, 307].includes(evaPeople.status), `gardener must be redirected from admin, got ${evaPeople.status}`);

// 4. English via cookie.
const en = await (await fetch(`${APP}/login`, { headers: { cookie: "locale=en" } })).text();
assert.match(en, /Send sign-in link/);

console.log("E2E OK");
