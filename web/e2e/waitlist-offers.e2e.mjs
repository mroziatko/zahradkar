// docs/features/waitlist-offers.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { admin, gardener, jar, sql } from "./lib.mjs";

const rnd = () => Math.random().toString(36).slice(2, 8);
const sha = (s) => createHash("sha256").update(s).digest("hex");
const circle = { kind: "circle", center: { x: 50, y: 50 }, r: 1 };

async function seed({ verified = true, token, offeredDaysAgo, bedNo = `WO${rnd()}` } = {}) {
  const db = sql();
  const email = `wo-${rnd()}@example.com`, bedId = `wo-${rnd()}`;
  await db`insert into bed(id, number, kind, shape, area_m2, active) values (${bedId}, ${bedNo}, 'raised', ${db.json(circle)}, 3, true)`;
  await db`insert into waitlist(id, name, email, preference, token_hash, consent_at, verified_at, offer_bed_id, offer_token_hash, offered_at)
    values (gen_random_uuid()::text, 'Test Applicant', ${email}, 'any', 'x', now(), ${verified ? new Date() : null}, ${token ? bedId : null}, ${token ? sha(token) : null},
    ${offeredDaysAgo != null ? new Date(Date.now() - offeredDaysAgo * 864e5) : null})`;
  await db.end();
  return { email, bedId, bedNo };
}
const query = async (f) => { const db = sql(); try { return await f(db); } finally { await db.end(); } };

test("the admin page is admin only and lists applicants with free beds", async () => {
  assert.equal((await jar().fetch("/admin/waitlist")).status, 307);
  const g = await gardener(`wo-g-${rnd()}@example.com`);
  assert.equal((await g.fetch("/admin/waitlist")).headers.get("location"), "/");
  const { bedNo } = await seed();
  const html = await (await (await admin()).fetch("/admin/waitlist")).text();
  assert.match(html, /Test Applicant/);
  assert.ok(html.includes(`>${bedNo}</option>`), "free bed can be offered");
});

test("accepting an offer creates the account, assigns the bed and closes the entry", async () => {
  const token = `tok-${rnd()}`;
  const { email, bedId } = await seed({ token, offeredDaysAgo: 1 });
  const get = await jar().fetch(`/waitlist/accept?token=${token}`);
  assert.equal(get.headers.get("location"), `/waitlist?offer=${token}`, "GET only shows the confirm page");
  assert.equal((await query((db) => db`select 1 from waitlist where email = ${email}`)).length, 1, "GET changes nothing");
  assert.match(await (await jar().fetch(`/waitlist?offer=${token}`)).text(), /waitlist-confirm/);
  const res = await jar().fetch("/waitlist/accept", { method: "POST", body: new URLSearchParams({ token }) });
  assert.equal(res.headers.get("location"), "/waitlist?accepted=1");
  await query(async (db) => {
    const [u] = await db`select id, role from "user" where email = ${email}`;
    assert.equal(u.role, "gardener");
    assert.equal((await db`select 1 from bed_gardener where bed_id = ${bedId} and user_id = ${u.id}`).length, 1);
    assert.equal((await db`select 1 from waitlist where email = ${email} and closed_at is not null and offer_token_hash is null`).length, 1, "closed, not deleted");
  });
  assert.equal((await jar().fetch("/waitlist/accept", { method: "POST", body: new URLSearchParams({ token }) })).headers.get("location"), "/waitlist?error=offer", "link works once");
  assert.equal((await jar().fetch("/waitlist/accept", { method: "POST", body: new URLSearchParams({ token: "nope" }) })).headers.get("location"), "/waitlist?error=offer");
});

test("an offer unanswered for seven days is flagged to the admin", async () => {
  const token = `tok-${rnd()}`;
  const { bedNo } = await seed({ token, offeredDaysAgo: 8 });
  const html = await (await (await admin()).fetch("/admin/waitlist")).text();
  assert.match(html, /No answer for over 7 days|Bez odpovede viac ako 7 dní/);
  assert.ok(!html.includes(`>${bedNo}</option>`), "an offered bed is not free");
});

test("one bed cannot hold two open offers", async () => {
  const { bedId } = await seed({ token: `tok-${rnd()}`, offeredDaysAgo: 1 });
  const { email } = await seed({});
  await assert.rejects(query((db) => db`update waitlist set offer_bed_id = ${bedId} where email = ${email}`), /unique/);
});
