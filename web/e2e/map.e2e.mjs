// docs/features/map-model.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const bed = (id, number, x) => ({ id, type: "bed", shape: { kind: "polygon", points: rect(x, 0, 1.5, 4) }, bed: { number, kind: "raised" } });
const json = (body) => ({ method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function loadDraft(a) {
  const res = await a.fetch("/api/map?draft");
  assert.equal(res.status, 200);
  return res.json();
}

test("admin saves a draft, publishes it, and beds follow the map", async () => {
  const a = await admin();
  const g = await gardener();
  let { updatedAt } = await loadDraft(a);

  const map1 = { version: 1, features: [{ id: "outline", type: "outline", shape: { kind: "polygon", points: rect(0, 0, 20, 10) } }, bed("e2e-b1", "B1", 1), bed("e2e-b2", "B2", 4)] };
  let res = await a.fetch("/api/map", json({ map: map1, baseUpdatedAt: updatedAt }));
  assert.equal(res.status, 200);
  updatedAt = (await res.json()).updatedAt;

  // Gardeners see only the published map, never the draft.
  assert.equal((await g.fetch("/api/map?draft")).status, 403);
  assert.equal((await g.fetch("/api/map", json({ map: map1, baseUpdatedAt: updatedAt }))).status, 403);
  assert.equal((await g.fetch("/api/map/publish", { method: "POST" })).status, 403);

  res = await a.fetch("/api/map/publish", { method: "POST" });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).beds, 2);
  const published = await (await g.fetch("/api/map")).json();
  assert.deepEqual(published.map.features.map((f) => f.id), ["outline", "e2e-b1", "e2e-b2"]);

  // Remove B2 and renumber B1 → B2: B1's row keeps its id, the old B2 turns inactive (history kept).
  const map2 = { version: 1, features: [bed("e2e-b1", "B2", 1)] };
  res = await a.fetch("/api/map", json({ map: map2, baseUpdatedAt: updatedAt }));
  assert.equal(res.status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const db = sql();
  const rows = await db`select id, number, active, round(area_m2::numeric, 2) as area from bed where id like 'e2e-%' order by id`;
  await db.end();
  assert.deepEqual(rows.map((r) => [r.id, r.number, r.active, Number(r.area)]), [["e2e-b1", "B2", true, 6], ["e2e-b2", "B2", false, 6]]);
});

test("a stale save is refused instead of overwriting someone else's work", async () => {
  const a = await admin();
  const { map, updatedAt } = await loadDraft(a);
  assert.equal((await a.fetch("/api/map", json({ map, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map", json({ map, baseUpdatedAt: updatedAt }))).status, 409);
});

test("an invalid map is refused", async () => {
  const a = await admin();
  const { updatedAt } = await loadDraft(a);
  const bad = { version: 1, features: [bed("x1", "B9", 0), bed("x2", "b9", 3)] };
  const res = await a.fetch("/api/map", json({ map: bad, baseUpdatedAt: updatedAt }));
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /used twice/);
});
