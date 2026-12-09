// docs/features/plants.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, jar, sql } from "./lib.mjs";

const post = (j, fields) => j.fetch("/api/plants", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields) });
const list = async (j) => (await (await j.fetch("/api/plants")).json());
const clean = async () => { const db = sql(); await db`delete from plant where latin like 'Testus %'`; await db.end(); };

test("seed has plants and companion pairs", async () => {
  const a = await admin();
  const { plants, companions } = await list(a);
  assert.ok(plants.some((p) => p.latin === "Solanum lycopersicum"));
  assert.ok(companions.some((c) => c.relation === "good") && companions.some((c) => c.relation === "bad"));
});

test("admin CRUD and companions; gardener cannot", async () => {
  await clean();
  const a = await admin();
  const g = await gardener("pl-eva@example.com");
  assert.equal((await post(g, { action: "create", latin: "Testus one" })).status, 403);
  assert.equal((await post(jar(), { action: "propose", latin: "Testus anon" })).status, 401);
  assert.equal((await post(a, { action: "create", latin: "Testus one", nameSk: "Skúška", nameEn: "Trial", sow: "3", plant: "5" })).status, 303);
  assert.equal((await post(a, { action: "create", latin: "testus ONE" })).status, 400, "Latin name is unique");
  assert.equal((await post(a, { action: "create", latin: "Testus two" })).status, 303);
  const find = async (l) => (await list(a)).plants.find((p) => p.latin === l);
  const one = await find("Testus one"), two = await find("Testus two");
  assert.deepEqual([one.sowMonths, one.plantMonths], [[3], [5]]);

  assert.equal((await post(a, { action: "update", id: one.id, latin: "Testus one", nameSk: "Zmenené", sow: "4" })).status, 303);
  assert.equal((await find("Testus one")).nameSk, "Zmenené");

  assert.equal((await post(a, { action: "companion", id: one.id, other: two.id, relation: "bad" })).status, 303);
  assert.equal((await post(a, { action: "companion", id: two.id, other: one.id, relation: "good" })).status, 303);
  const pairs = (await list(a)).companions.filter((c) => [one.id, two.id].includes(c.plantA) && [one.id, two.id].includes(c.plantB));
  assert.equal(pairs.length, 1, "a pair is stored once and replaced");
  assert.equal(pairs[0].relation, "good");
  assert.equal((await post(a, { action: "companion", id: one.id, other: one.id, relation: "good" })).status, 400);
  assert.match(await (await g.fetch("/plants?q=testus")).text(), /Testus one/);
  assert.equal((await g.fetch("/admin/plants")).status, 307);

  for (const action of ["update", "delete", "uncompanion"]) assert.equal((await post(g, { action, id: one.id, other: two.id, latin: "Hacked" })).status, 403, action);
  assert.equal((await post(g, { action: "companion", id: one.id, other: two.id, relation: "bad" })).status, 403);
  assert.equal((await find("Testus one")).latin, "Testus one");
  await post(a, { action: "delete", id: two.id });
  assert.equal(await find("Testus two"), undefined);
  assert.equal((await list(a)).companions.filter((c) => c.plantA === two.id || c.plantB === two.id).length, 0, "pairs go with the plant");
  await clean();
});

test("gardener proposes, only the admin's approval makes it visible", async () => {
  await clean();
  const a = await admin();
  const g = await gardener("pl-eva@example.com");
  assert.equal((await post(g, { action: "propose", latin: "Testus three", nameSk: "Návrh" })).status, 303);
  assert.ok(!(await list(g)).plants.some((p) => p.latin === "Testus three"), "not listed yet");
  assert.match(await (await g.fetch("/plants")).text(), /Testus three/, "own proposal is shown to its author");
  assert.ok(!(await (await (await gardener("pl-jan@example.com")).fetch("/plants")).text()).includes("Testus three"));
  const db = sql();
  const [{ id, status }] = await db`select id, status from plant where latin = 'Testus three'`;
  await db.end();
  assert.equal(status, "proposed");
  assert.equal((await post(g, { action: "approve", id })).status, 403);
  assert.ok(!(await list(await gardener("pl-jan@example.com"))).plants.some((p) => p.latin === "Testus three"), "other gardener sees no proposal");
  const dup = await post(g, { action: "propose", latin: "testus THREE", next: "/plants" });
  assert.equal(dup.status, 303, "form post gets a redirect, not JSON");
  assert.equal(dup.headers.get("location"), "/plants?err=1");
  assert.equal((await post(a, { action: "approve", id })).status, 303);
  assert.ok((await list(g)).plants.some((p) => p.latin === "Testus three"));
  await clean();
});
