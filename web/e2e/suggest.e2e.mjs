// docs/features/suggestions.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sq = (id, n, x0) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 90 }, { x: x0 + 2, y: 90 }, { x: x0 + 2, y: 92 }, { x: x0, y: 92 }] }, bed: { number: n, kind: "raised" } });

test("suggestions: ranked by neighbours' crops, conflicts and unknown neighbours marked, access", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  // S1 has S2 (gap 0.5 m) and S3 (gap 1 m) as neighbours; S4 is far away
  const features = [sq("sg1", "S1", 20), sq("sg2", "S2", 22.5), sq("sg3", "S3", 17), sq("sg4", "S4", 40)];
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const eva = await gardener("sg-eva@example.com");
  const jan = await gardener("sg-jan@example.com");
  const db = sql();
  await db`delete from planting where bed_id in ('sg1','sg2','sg3','sg4')`;
  await db`delete from bed_gardener where bed_id in ('sg1','sg2','sg3','sg4')`;
  await db`insert into bed_gardener(bed_id, user_id) select 'sg1', id from "user" where email = 'sg-eva@example.com'`;
  const plant = async (latin) => (await db`select id from plant where latin = ${latin}`)[0].id;
  const year = new Date().getFullYear();
  const [whole] = (await (await a.fetch("/api/beds/sg2/sections")).json()).sections;
  assert.equal((await a.fetch("/api/beds/sg2/plantings", json("POST", { sectionId: whole.id, plantId: await plant("Allium cepa"), season: year, status: "planned" }))).status, 200);

  const html = await (await eva.fetch("/bed/sg1/suggest")).text();
  const cards = [...html.matchAll(/data-testid="suggestion"[^>]*data-verdict="(\w+)"/g)].map((m) => m[1]);
  assert.ok(cards.length >= 10);
  assert.equal(cards.at(-1), "conflict"); // conflicts sink to the bottom
  assert.equal(cards[0], "fit"); // carrot/pea-like friends of onion come first
  assert.ok(html.includes("Phaseolus") === false); // names, not Latin
  assert.match(html, /S2/);
  assert.match(html, /data-testid="unknown-neighbour"/); // S3 grows nothing
  assert.doesNotMatch(html, />S4(<!-- -->)? ·/); // not a neighbour
  assert.doesNotMatch(html, /sg-jan|sg-eva|@example\.com/); // bed numbers only
  // the other season has no crops, so every neighbour is unknown and nothing conflicts
  const next = await (await eva.fetch(`/bed/sg1/suggest?season=${year + 1}`)).text();
  assert.doesNotMatch(next, /data-verdict="conflict"/);
  assert.equal((await jan.fetch("/bed/sg1/suggest")).status, 404);
  assert.match(await (await eva.fetch("/bed/sg1")).text(), /data-testid="suggest-link"/);
  await db.end();
});
