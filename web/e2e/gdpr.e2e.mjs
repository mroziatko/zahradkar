// docs/features/gdpr.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql, APP } from "./lib.mjs";

const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const rnd = () => Math.random().toString(36).slice(2, 8);
const circle = { kind: "circle", center: { x: 60, y: 60 }, r: 1 };
const query = async (f) => { const db = sql(); try { return await f(db); } finally { await db.end(); } };

/** Posts a server-action form found on `page`: the action id is the hidden `$ACTION_ID_…` field the form renders. */
async function submit(j, page, fields, pick = 0) {
  const html = await (await j.fetch(page)).text();
  const ids = [...html.matchAll(/name="(\$ACTION_ID_[^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids[pick], `no form on ${page}`);
  const form = new FormData();
  form.set(ids[pick], "");
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return j.fetch(page, { method: "POST", body: form, headers: { origin: APP } });
}

async function seedGardener() {
  const email = `gd-${rnd()}@example.com`, bedId = `gd-${rnd()}`;
  const g = await gardener(email);
  const form = new FormData();
  form.append("file", new Blob([PNG], { type: "image/png" }), "a.png");
  const { url } = await (await g.fetch("/api/files", { method: "POST", body: form })).json();
  const fileId = url.split("/").pop();
  const entryId = await query(async (db) => {
    await db`insert into bed(id, number, kind, shape, area_m2, active) values (${bedId}, ${"GD" + rnd()}, 'raised', ${db.json(circle)}, 3, true)`;
    const [u] = await db`select id from "user" where email = ${email}`;
    await db`insert into bed_gardener(bed_id, user_id) values (${bedId}, ${u.id})`;
    const [e] = await db`insert into field_entry(id, bed_id, type, title, note, file_id, author_id) values (gen_random_uuid()::text, ${bedId}, 'care', 'Watered', 'x', ${fileId}, ${u.id}) returning id`;
    return e.id;
  });
  return { g, email, fileId, entryId };
}

test("a gardener deletes their account: photos go, field-book entries stay anonymous", async () => {
  const { g, email, fileId, entryId } = await seedGardener();
  assert.equal((await g.fetch(`/files/${fileId}`)).status, 200);
  const res = await submit(g, "/account", { confirm: "on" });
  assert.ok(res.status < 400, `status ${res.status}`);
  await query(async (db) => {
    assert.equal((await db`select 1 from "user" where email = ${email}`).length, 0);
    assert.equal((await db`select 1 from file where id = ${fileId}`).length, 0, "photo deleted");
    const [e] = await db`select author_id, file_id, title from field_entry where id = ${entryId}`;
    assert.equal(e.title, "Watered", "entry kept");
    assert.equal(e.author_id, null, "anonymized: former gardener");
    assert.equal(e.file_id, null);
  });
  assert.equal((await g.fetch("/account")).status, 307, "the session is gone");
});

test("deleting needs the confirmation box and admins cannot delete themselves", async () => {
  const { g, email } = await seedGardener();
  await submit(g, "/account", {});
  assert.equal((await query((db) => db`select 1 from "user" where email = ${email}`)).length, 1);
  const a = await admin();
  assert.match(await (await a.fetch("/account")).text(), /Admins cannot delete|Administrátor nemôže zmazať/);
});

test("the admin deletes a gardener from the people page", async () => {
  const { email, fileId } = await seedGardener();
  const a = await admin();
  const id = (await query((db) => db`select id from "user" where email = ${email}`))[0].id;
  // the people page has many forms; the delete form is the one that renders `deletePerson`: try each until the user is gone
  const html = await (await a.fetch("/admin/people")).text();
  const count = [...html.matchAll(/name="(\$ACTION_ID_[^"]+)"/g)].length;
  for (let i = 0; i < count; i++) {
    if (!(await query((db) => db`select 1 from "user" where id = ${id}`)).length) break;
    await submit(a, "/admin/people", { id }, i);
  }
  assert.equal((await query((db) => db`select 1 from "user" where email = ${email}`)).length, 0);
  assert.equal((await query((db) => db`select 1 from file where id = ${fileId}`)).length, 0);
});

test("closed waitlist entries older than the retention period are purged", async () => {
  const email = (n) => `gd-wl-${n}-${rnd()}@example.com`;
  const [old, recent, open] = [email("old"), email("recent"), email("open")];
  await query(async (db) => {
    for (const [e, closed] of [[old, 13 * 31], [recent, 30], [open, null]]) {
      await db`insert into waitlist(id, name, email, preference, token_hash, consent_at, closed_at) values (gen_random_uuid()::text, 'X', ${e}, 'any', 'x', now(), ${closed ? new Date(Date.now() - closed * 864e5) : null})`;
    }
  });
  const secret = process.env.CRON_SECRET;
  if (!secret) return; // set CRON_SECRET (docker compose and e2e) to run the purge check
  const res = await fetch(`${APP}/api/cron/digest`, { headers: { authorization: `Bearer ${secret}` } });
  assert.ok((await res.json()).purged >= 1);
  const left = await query((db) => db`select email from waitlist where email in ${db([old, recent, open])}`);
  assert.deepEqual(left.map((r) => r.email).sort(), [recent, open].sort());
});

test("a withdrawn waitlist entry leaves the admin list but is kept until retention ends", async () => {
  const email = `gd-wd-${rnd()}@example.com`;
  await query((db) => db`insert into waitlist(id, name, email, preference, token_hash, consent_at) values (gen_random_uuid()::text, 'Withdrawn Person', ${email}, 'any', 'x', now())`);
  const a = await admin();
  const id = (await query((db) => db`select id from waitlist where email = ${email}`))[0].id;
  assert.match(await (await a.fetch("/admin/waitlist")).text(), /Withdrawn Person/);
  const html = await (await a.fetch("/admin/waitlist")).text();
  const count = [...html.matchAll(/name="(\$ACTION_ID_[^"]+)"/g)].length;
  for (let i = 0; i < count; i++) {
    if ((await query((db) => db`select closed_at from waitlist where id = ${id}`))[0].closed_at) break;
    await submit(a, "/admin/waitlist", { id }, i);
  }
  assert.ok(!(await (await a.fetch("/admin/waitlist")).text()).includes("Withdrawn Person"));
  assert.equal((await query((db) => db`select 1 from waitlist where id = ${id}`)).length, 1, "row kept");
});
