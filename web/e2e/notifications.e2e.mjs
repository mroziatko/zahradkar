// docs/features/notifications.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { APP, admin, gardener, invite, jar, requestLink, sql, MAIL } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sq = (id, n, x0) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 120 }, { x: x0 + 2, y: 120 }, { x: x0 + 2, y: 122 }, { x: x0, y: 122 }] }, bed: { number: n, kind: "raised" } });
const clearMail = () => fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
const mailsTo = async (addr) => {
  await new Promise((r) => setTimeout(r, 600));
  const list = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + addr)}`)).json()).messages ?? [];
  return Promise.all(list.map(async (m) => await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json()));
};

// Submits a server-action form rendered on a page (no-JS POST), picking the form by a marker in its HTML.
const submit = async (j, path, marker, extra = {}) => {
  const html = await (await j.fetch(path)).text();
  const form = html.split("<form").find((f) => f.includes(marker));
  const fd = new FormData();
  for (const m of form.split("</form>")[0].matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], m[2] ?? "");
  for (const [k, v] of Object.entries(extra)) for (const x of [v].flat()) fd.append(k, x);
  return j.fetch(path, { method: "POST", body: fd });
};

test("notifications: preferences, pest radius, templates, push subscription, digest, localized sign-in", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features: [sq("nt1", "N1", 0), sq("nt2", "N2", 3), sq("nt3", "N3", 60)] }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const ua = await gardener("nt-a@example.com");
  const ub = await gardener("nt-b@example.com");
  const uc = await gardener("nt-c@example.com");
  const db = sql();
  await db`delete from field_entry where bed_id in ('nt1','nt2','nt3')`;
  await db`delete from bed_gardener where bed_id in ('nt1','nt2','nt3')`;
  for (const [bed, who] of [["nt1", "nt-a"], ["nt2", "nt-b"], ["nt3", "nt-c"]]) await db`insert into bed_gardener(bed_id, user_id) select ${bed}, id from "user" where email = ${who + "@example.com"}`;
  await db`delete from notification_pref where user_id in (select id from "user" where email like 'nt-%@example.com')`;
  await db`delete from notification_template`;
  await db`update "user" set locale = null where email like 'nt-%@example.com'`;
  await db`insert into garden_settings(id) values (1) on conflict (id) do nothing`;
  await db`update garden_settings set default_categories = '{pest,task,pinned,digest}', default_channels = '{email,push}', default_pest_radius_m = 5, last_digest_at = null`;
  const pest = (j, title) => j.fetch("/api/beds/nt1/field-book", json("POST", { type: "pests", title }));

  // default radius 5 m: the neighbour is told, the far gardener and the reporter are not
  await clearMail();
  assert.equal((await pest(ua, "Aphids")).status, 201);
  assert.match((await mailsTo("nt-b@example.com"))[0]?.Subject ?? "", /Škodca pri hriadke N1/);
  assert.equal((await mailsTo("nt-c@example.com")).length, 0);
  assert.equal((await mailsTo("nt-a@example.com")).length, 0);

  // the far gardener widens the radius to the whole garden through the settings page
  assert.match(await (await uc.fetch("/notifications")).text(), /name="radius"/);
  assert.equal((await submit(uc, "/notifications", 'name="radius"', { categories: ["pest", "digest"], channels: ["email"], radius: "0" })).status, 200);
  const [saved] = await db`select p.categories, p.channels, p.pest_radius_m from notification_pref p join "user" u on u.id = p.user_id where u.email = 'nt-c@example.com'`;
  assert.deepEqual([saved.categories, saved.channels, saved.pest_radius_m], [["pest", "digest"], ["email"], 0]);
  await clearMail();
  assert.equal((await pest(ua, "Slugs")).status, 201);
  assert.equal((await mailsTo("nt-c@example.com")).length, 1);

  // opting out of the category silences it
  await submit(ub, "/notifications", 'name="radius"', { categories: ["digest"], channels: ["email"], radius: "5" });
  await clearMail();
  await pest(ua, "Moles");
  assert.equal((await mailsTo("nt-b@example.com")).length, 0);

  // invalid input is ignored, gardeners cannot open the admin page
  assert.equal((await submit(uc, "/notifications", 'name="radius"', { categories: ["pest"], channels: ["email"], radius: "-3" })).status, 200);
  const [still] = await db`select p.pest_radius_m from notification_pref p join "user" u on u.id = p.user_id where u.email = 'nt-c@example.com'`;
  assert.equal(still.pest_radius_m, 0);
  assert.equal((await uc.fetch("/admin/notifications")).status, 307);

  // admin edits the pest template (Slovak) and the defaults
  assert.equal((await submit(a, "/admin/notifications", 'data-testid="tpl-pest"', { subject_sk: "Pozor, škodca pri {bed}!", body_sk: "Pozri hriadku {bed}.", subject_en: "", body_en: "" })).status, 200);
  await clearMail();
  await pest(ua, "Ants");
  assert.equal((await mailsTo("nt-c@example.com"))[0]?.Subject, "Pozor, škodca pri N1!");
  assert.equal((await submit(a, "/admin/notifications", 'data-testid="defaults"', { categories: ["task"], channels: ["email"], radius: "9" })).status, 200);
  const [d] = await db`select default_categories, default_pest_radius_m from garden_settings where id = 1`;
  assert.deepEqual([d.default_categories, d.default_pest_radius_m], [["task"], 9]);
  await db`delete from notification_template`;

  // Web Push subscription API
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "p", auth: "a" } };
  assert.equal((await (await jar()).fetch("/api/notifications/push", json("POST", sub))).status, 401);
  assert.equal((await uc.fetch("/api/notifications/push", json("POST", { endpoint: "http://x", keys: {} }))).status, 400);
  assert.equal((await uc.fetch("/api/notifications/push", json("POST", { ...sub, endpoint: "https://internal.local/x" }))).status, 400, "only known push services");
  assert.equal((await uc.fetch("/api/notifications/push", json("POST", sub))).status, 201);
  assert.equal((await db`select 1 from push_subscription where endpoint = ${sub.endpoint}`).length, 1);
  assert.equal((await ub.fetch("/api/notifications/push", json("DELETE", { endpoint: sub.endpoint }))).status, 200);
  assert.equal((await db`select 1 from push_subscription where endpoint = ${sub.endpoint}`).length, 1, "another user cannot remove it");
  assert.equal((await uc.fetch("/api/notifications/push", json("DELETE", { endpoint: sub.endpoint }))).status, 200);
  assert.equal((await db`select 1 from push_subscription where endpoint = ${sub.endpoint}`).length, 0);

  // weekly digest: co-gardener entries only, opt-out respected, cron endpoint guarded
  await db`insert into bed_gardener(bed_id, user_id) select 'nt1', id from "user" where email = 'nt-b@example.com' on conflict do nothing`;
  await db`update garden_settings set default_categories = '{pest,task,pinned,digest}'`;
  await db`insert into notification_pref(user_id, categories, channels, pest_radius_m) select id, '{digest}', '{email}', 5 from "user" where email = 'nt-b@example.com' on conflict (user_id) do update set categories = '{digest}', channels = '{email}'`;
  await clearMail();
  const secret = process.env.CRON_SECRET;
  const callCron = () => fetch(`${APP}/api/cron/digest`, { headers: { authorization: `Bearer ${secret}` } });
  if (!secret) assert.equal((await fetch(`${APP}/api/cron/digest`)).status, 404, "no CRON_SECRET: endpoint is off (set it to run the digest checks)");
  else {
    const cron = await callCron();
    assert.equal(cron.status, 200);
    assert.ok((await cron.json()).sent >= 1);
    assert.equal((await fetch(`${APP}/api/cron/digest`)).status, 401);
    assert.equal((await (await callCron()).json()).sent, 0, "second call within six days sends nothing");
    const digestB = (await mailsTo("nt-b@example.com"))[0];
    assert.match(digestB?.Subject ?? "", /prehľad/);
    assert.match(digestB.Text, /N1/);
    assert.equal((await mailsTo("nt-b@example.com")).filter((m) => /prehľad/.test(m.Subject)).length, 1, "one digest only");
    assert.equal((await mailsTo("nt-a@example.com")).filter((m) => /prehľad/.test(m.Subject)).length, 0, "own entries are not in the digest");
  }

  // sign-in e-mail follows the stored language
  await invite("nt-en@example.com");
  await db`update "user" set locale = 'en' where email = 'nt-en@example.com'`;
  await db`update "user" set locale = 'sk' where email = 'nt-b@example.com'`;
  await clearMail();
  await requestLink(jar(), "nt-en@example.com");
  await requestLink(jar(), "nt-b@example.com");
  const en = (await mailsTo("nt-en@example.com"))[0];
  assert.equal(en.Subject, "Sign in to Hriadka");
  assert.match(en.Text, /callback\/nodemailer/);
  assert.equal((await mailsTo("nt-b@example.com"))[0].Subject, "Prihlásenie do Hriadky");
  await db.end();
});
