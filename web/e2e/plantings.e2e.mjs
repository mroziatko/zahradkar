// docs/features/plantings.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sq = (id, n, x0) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 70 }, { x: x0 + 2, y: 70 }, { x: x0 + 2, y: 72 }, { x: x0, y: 72 }] }, bed: { number: n, kind: "raised" } });

test("plantings: plan, plant, confirm, section deletion, access", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features: [sq("pl1", "P1", 0)] }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const eva = await gardener("pl-eva@example.com");
  const jan = await gardener("pl-jan@example.com");
  const db = sql();
  await db`delete from planting where bed_id = 'pl1'`;
  await db`delete from bed_section where bed_id = 'pl1'`;
  await db`delete from bed_gardener where bed_id = 'pl1'`;
  await db`insert into bed_gardener(bed_id, user_id) select 'pl1', id from "user" where email = 'pl-eva@example.com'`;
  const [{ id: plantId }] = await db`select id from plant where status = 'approved' limit 1`;
  const year = new Date().getFullYear();
  const url = "/api/beds/pl1/plantings";
  const [whole] = (await (await eva.fetch("/api/beds/pl1/sections")).json()).sections;

  // plan for next season and plant this season
  assert.equal((await eva.fetch(url, json("POST", { sectionId: whole.id, plantId, season: year + 1, status: "planned" }))).status, 200);
  assert.equal((await eva.fetch(url, json("POST", { sectionId: whole.id, plantId, season: year, status: "planned" }))).status, 200);
  // refused: far season, planted next season, unknown section, unknown plant
  for (const bad of [{ season: year + 2, status: "planned" }, { season: year + 1, status: "planted" }, { sectionId: "nope" }, { plantId: "nope" }])
    assert.equal((await eva.fetch(url, json("POST", { sectionId: whole.id, plantId, season: year, status: "planned", ...bad }))).status, 400);

  // the bed screen shows both seasons
  const page = await (await eva.fetch("/bed/pl1")).text();
  assert.equal((page.match(/data-testid="planting"/g) ?? []).length, 2);
  assert.match(page, new RegExp(`Plan for ${year + 1}|Plán na ${year + 1}`));

  // confirm this season's plan; next season's plan can't be confirmed yet
  const { plantings } = await (await eva.fetch(url)).json();
  const now = plantings.find((p) => p.season === year), next = plantings.find((p) => p.season === year + 1);
  assert.equal((await eva.fetch(url, json("PATCH", { id: next.id }))).status, 400);
  assert.equal((await eva.fetch(url, json("PATCH", { id: now.id }))).status, 200);
  assert.equal((await (await eva.fetch(url)).json()).plantings.find((p) => p.id === now.id).status, "planted");

  // access
  assert.equal((await jan.fetch(url)).status, 404);
  assert.equal((await jan.fetch(url, json("POST", { sectionId: whole.id, plantId, season: year, status: "planned" }))).status, 404);
  assert.equal((await jan.fetch(`${url}?id=${now.id}`, { method: "DELETE" })).status, 404);

  // removing a section removes its plantings; a plan can be deleted
  const half = (id, x0, x1) => ({ id, shape: { kind: "polygon", points: [{ x: x0, y: 70 }, { x: x1, y: 70 }, { x: x1, y: 72 }, { x: x0, y: 72 }] } });
  assert.equal((await eva.fetch("/api/beds/pl1/sections", json("PUT", { sections: [half("pa", 0, 1), half("pb", 1, 2)] }))).status, 200);
  assert.equal((await (await eva.fetch(url)).json()).plantings.length, 0);
  assert.equal((await eva.fetch(url, json("POST", { sectionId: "pb", plantId, season: year + 1, status: "planned" }))).status, 200);
  const [p] = (await (await eva.fetch(url)).json()).plantings;
  assert.equal((await eva.fetch(`${url}?id=${p.id}`, { method: "DELETE" })).status, 200);
  assert.equal((await (await a.fetch(url)).json()).plantings.length, 0);
  await db.end();
});
