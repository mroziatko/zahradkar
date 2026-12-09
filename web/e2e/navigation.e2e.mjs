// docs/features/navigation.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { APP, admin, gardener, sql } from "./lib.mjs";

test("navigation: tab bar, bed tab, placeholders", async () => {
  assert.ok(!(await (await fetch(`${APP}/login`)).text()).includes("tabbar"), "no bar when signed out");

  const eva = await gardener("nav-eva@example.com");
  const db = sql();
  await db`delete from bed_gardener where user_id in (select id from "user" where email = 'nav-eva@example.com')`;
  const html = await (await eva.fetch("/plants")).text();
  assert.match(html, /class="tabbar"/);
  for (const h of ["/map", "/bed", "/plants", "/board", "/tasks"]) assert.ok(html.includes(`href="${h}"`), h);
  assert.match(html, /aria-current="page"[^>]*>(Rastliny|Plants)</);

  const none = await eva.fetch("/bed");
  assert.equal(none.status, 200);
  assert.match(await none.text(), /class="notice"/);

  await db.end();

  for (const p of ["/board", "/tasks"]) {
    const r = await eva.fetch(p);
    assert.equal(r.status, 200);
    assert.match(await r.text(), /class="tabbar"/);
  }
});

test("navigation: /bed redirects to own bed", async () => {
  const a = await admin();
  const json = { "content-type": "application/json" };
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  const sq = { id: "nav1", type: "bed", shape: { kind: "polygon", points: [{ x: 0, y: 80 }, { x: 1, y: 80 }, { x: 1, y: 81 }, { x: 0, y: 81 }] }, bed: { number: "N1", kind: "raised" } };
  assert.equal((await a.fetch("/api/map", { method: "PUT", headers: json, body: JSON.stringify({ map: { version: 1, features: [sq] }, baseUpdatedAt: updatedAt }) })).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const eva = await gardener("nav-eva@example.com");
  const db = sql();
  await db`insert into bed_gardener(bed_id, user_id) select 'nav1', id from "user" where email = 'nav-eva@example.com' on conflict do nothing`;
  await db.end();
  const r = await eva.fetch("/bed");
  assert.equal(r.status, 307);
  assert.equal(r.headers.get("location"), "/bed/nav1");
});
