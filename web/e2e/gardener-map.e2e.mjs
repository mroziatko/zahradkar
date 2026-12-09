// docs/features/gardener-map.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, jar, sql } from "./lib.mjs";

const json = { "content-type": "application/json" };
const sq = (id, n, x) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x, y: 60 }, { x: x + 1, y: 60 }, { x: x + 1, y: 61 }, { x, y: 61 }] }, bed: { number: n, kind: "raised" } });

test("gardener map shows own bed, neighbour numbers only, no names", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  const map = { version: 1, features: [sq("gm1", "G1", 0), sq("gm2", "G2", 2), sq("gm3", "G3", 30)] };
  assert.equal((await a.fetch("/api/map", { method: "PUT", headers: json, body: JSON.stringify({ map, baseUpdatedAt: updatedAt }) })).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  await a.fetch("/api/neighbours", { method: "PUT", headers: json, body: JSON.stringify({ threshold: 1.5 }) });

  const eva = await gardener("gm-eva@example.com");
  await gardener("gm-jan@example.com");
  const db = sql();
  await db`delete from bed_gardener where bed_id in ('gm1','gm2','gm3')`;
  await db`insert into bed_gardener(bed_id, user_id) select 'gm1', id from "user" where email = 'gm-eva@example.com'`;
  await db`insert into bed_gardener(bed_id, user_id) select 'gm3', id from "user" where email = 'gm-jan@example.com'`;
  await db`insert into bed_gardener(bed_id, user_id) select 'gm2', id from "user" where email = 'gm-jan@example.com'`;
  await db.end();

  const html = await (await eva.fetch("/map")).text();
  assert.match(html, /href="\/bed\/gm1"/);
  assert.ok(!html.includes("/bed/gm2") && !html.includes("/bed/gm3"));
  assert.ok(html.includes(">G2<"), "neighbour labelled by number");
  assert.ok(!html.includes(">G3<"), "far bed unlabelled");
  assert.ok(!/gm-jan|gm-eva|admin@hriadka/.test(html), "no e-mails");

  const bed = await eva.fetch("/bed/gm1");
  assert.equal(bed.status, 200);
  const bedHtml = await bed.text();
  assert.match(bedHtml, /G2/);
  assert.ok(!/gm-jan/.test(bedHtml));
  assert.equal((await eva.fetch("/bed/gm3")).status, 404);
  assert.equal((await eva.fetch("/bed/nope")).status, 404);
});

test("map requires sign-in", async () => {
  const res = await jar().fetch("/map");
  assert.equal(res.status, 307);
  assert.match(res.headers.get("location"), /login/);
});
