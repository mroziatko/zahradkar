// docs/features/unmaintained-bed.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql, MAIL } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sq = (id, n, x0) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 90 }, { x: x0 + 2, y: 90 }, { x: x0 + 2, y: 92 }, { x: x0, y: 92 }] }, bed: { number: n, kind: "raised" } });
const mailTo = async (addr) => (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("bcc:" + addr)}`)).json()).messages?.length ?? 0;

// Submits a server-action form rendered on the page (no-JS POST), picking the form by a marker in its HTML.
const submit = async (j, html, marker, extra = {}) => {
  const form = html.split("<form").find((f) => f.includes(marker));
  const fd = new FormData();
  for (const m of form.split("</form>")[0].matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], m[2] ?? "");
  for (const [k, v] of Object.entries(extra)) for (const x of [v].flat()) fd.append(k, x);
  return j.fetch("/admin/unmaintained", { method: "POST", body: fd });
};
const mails = async (q) => {
  const list = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(q)}`)).json()).messages ?? [];
  return Promise.all(list.map(async (m) => JSON.stringify(await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json())));
};

test("unmaintained bed: counter, winter pause, remind, tell admin", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features: [sq("um1", "U1", 0), sq("um2", "U2", 3), sq("um3", "U3", 40)] }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const ua = await gardener("um-a@example.com");
  const ub = await gardener("um-b@example.com");
  const uc = await gardener("um-c@example.com");
  const db = sql();
  await db`delete from bed_alert where bed_id in ('um1','um2','um3')`;
  await db`delete from field_entry where bed_id in ('um1','um2','um3')`;
  await db`delete from bed_gardener where bed_id in ('um1','um2','um3')`;
  await db`insert into bed_gardener(bed_id, user_id, created_at) select 'um1', id, now() - interval '3 days' from "user" where email = 'um-a@example.com'`;
  await db`insert into bed_gardener(bed_id, user_id, created_at) select 'um2', id, now() - interval '20 days' from "user" where email = 'um-b@example.com'`;
  await db`insert into bed_gardener(bed_id, user_id, created_at) select 'um3', id, now() from "user" where email = 'um-c@example.com'`;
  await db`insert into garden_settings(id, unmaintained_days, winter_months) values (1, 14, '{}') on conflict (id) do update set unmaintained_days = 14, winter_months = '{}'`;
  await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });

  // counter on the neighbour; the page never shows names
  const page = await (await ua.fetch("/bed/um1")).text();
  assert.match(page, /data-testid="nb-U2"/);
  assert.match(page, /20 dní bez záznamu/);
  assert.doesNotMatch(page, /um-b@example/);

  // outsiders and non-neighbours
  assert.equal((await uc.fetch("/api/beds/um2/alerts", json("POST", { kind: "remind" }))).status, 404);
  assert.equal((await ua.fetch("/api/beds/um1/alerts", json("POST", { kind: "remind" }))).status, 404);
  assert.equal((await ua.fetch("/api/beds/um2/alerts", json("POST", { kind: "x" }))).status, 400);

  // remind: once a week, e-mail to the bed's gardener, no sender name
  assert.equal((await ua.fetch("/api/beds/um2/alerts", json("POST", { kind: "remind" }))).status, 201);
  assert.equal((await ua.fetch("/api/beds/um2/alerts", json("POST", { kind: "remind" }))).status, 429);
  for (let i = 0; i < 20 && !(await mailTo("um-b@example.com")); i++) await new Promise((r) => setTimeout(r, 300));
  assert.equal(await mailTo("um-b@example.com"), 1);
  const [remindMail] = await mails("bcc:um-b@example.com");
  assert.doesNotMatch(remindMail, /um-a@example/);

  // tell admin: shown on the admin page, then resolved
  assert.equal((await ua.fetch("/api/beds/um2/alerts", json("POST", { kind: "admin" }))).status, 201);
  let adminPage = await (await a.fetch("/admin/unmaintained")).text();
  assert.equal((adminPage.match(/data-testid="report"/g) ?? []).length, 1);
  assert.equal((await ua.fetch("/admin/unmaintained")).status, 307);
  let adminMails = [];
  for (let i = 0; i < 20 && !adminMails.length; i++) { await new Promise((r) => setTimeout(r, 300)); adminMails = await mails("bcc:admin@hriadka.local"); }
  assert.equal(adminMails.length, 1);
  assert.doesNotMatch(adminMails[0], /um-a@example/);

  // admin saves threshold and winter months, then marks the report done
  await submit(a, adminPage, 'name="days"', { days: "21", months: ["12", "1"] });
  assert.deepEqual((await db`select unmaintained_days d, winter_months m from garden_settings where id = 1`).map((r) => [r.d, [...r.m].sort((x, y) => x - y)]), [[21, [1, 12]]]);
  await submit(a, adminPage, 'data-testid="report"');
  adminPage = await (await a.fetch("/admin/unmaintained")).text();
  assert.equal((adminPage.match(/data-testid="report"/g) ?? []).length, 0);
  await db`update garden_settings set unmaintained_days = 14, winter_months = '{}' where id = 1`;

  // winter pause: every month paused, nothing to report
  await db`update garden_settings set winter_months = '{1,2,3,4,5,6,7,8,9,10,11,12}' where id = 1`;
  assert.equal((await ua.fetch("/api/beds/um2/alerts", json("POST", { kind: "admin" }))).status, 409);
  assert.match(await (await ua.fetch("/bed/um1")).text(), /0 dní bez záznamu/);

  // a fresh entry resets the counter
  await db`update garden_settings set winter_months = '{}' where id = 1`;
  assert.equal((await ub.fetch("/api/beds/um2/field-book", json("POST", { type: "care", title: "Water" }))).status, 201);
  assert.equal((await ua.fetch("/api/beds/um2/alerts", json("POST", { kind: "admin" }))).status, 409);
  await db.end();
});
