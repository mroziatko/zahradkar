// docs/features/neighbours.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener } from "./lib.mjs";

const json = { "content-type": "application/json" };
const sq = (id, n, x) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x, y: 40 }, { x: x + 1, y: 40 }, { x: x + 1, y: 41 }, { x, y: 41 }] }, bed: { number: n, kind: "raised" } });

async function setup() {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  // n1 and n2 are 1 m apart, n3 is 10 m from n2.
  const map = { version: 1, features: [sq("nb1", "NB1", 0), sq("nb2", "NB2", 2), sq("nb3", "NB3", 12)] };
  assert.equal((await a.fetch("/api/map", { method: "PUT", headers: json, body: JSON.stringify({ map, baseUpdatedAt: updatedAt }) })).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  await a.fetch("/api/neighbours", { method: "PUT", headers: json, body: JSON.stringify({ threshold: 1.5 }) });
  for (const o of ["nb2", "nb3"]) await a.fetch("/api/neighbours", { method: "POST", headers: json, body: JSON.stringify({ a: "nb1", b: o, neighbour: o === "nb2" }) });
  return a;
}
const pairs = async (a) => (await (await a.fetch("/api/neighbours")).json()).pairs.filter((p) => p.a.startsWith("nb") && p.b.startsWith("nb")).map((p) => `${p.a}-${p.b}${p.manual ? "*" : ""}`).sort();
const put = (a, threshold) => a.fetch("/api/neighbours", { method: "PUT", headers: json, body: JSON.stringify({ threshold }) });
const post = (a, x, y, neighbour) => a.fetch("/api/neighbours", { method: "POST", headers: json, body: JSON.stringify({ a: x, b: y, neighbour }) });

test("close beds are neighbours and the threshold changes that", async () => {
  const a = await setup();
  assert.deepEqual(await pairs(a), ["nb1-nb2"]);
  assert.equal((await put(a, 0.5)).status, 200);
  assert.deepEqual(await pairs(a), []);
  assert.equal((await put(a, 20)).status, 200);
  assert.deepEqual(await pairs(a), ["nb1-nb2", "nb1-nb3", "nb2-nb3"]);
  assert.equal((await put(a, -1)).status, 400);
  assert.equal((await put(a, 100)).status, 400);
  assert.equal((await (await a.fetch("/api/neighbours")).json()).threshold, 20);
  await put(a, 1.5);
});

test("manual add and remove survive threshold changes; matching the geometry drops the override", async () => {
  const a = await setup();
  assert.equal((await post(a, "nb3", "nb1", true)).status, 200);
  assert.deepEqual(await pairs(a), ["nb1-nb2", "nb1-nb3*"]);
  assert.equal((await post(a, "nb1", "nb2", false)).status, 200);
  assert.deepEqual(await pairs(a), ["nb1-nb3*"]);
  await put(a, 20);
  assert.ok(!(await pairs(a)).includes("nb1-nb2"), "removed pair stays removed");
  await put(a, 1.5);
  assert.equal((await post(a, "nb1", "nb2", true)).status, 200);
  assert.deepEqual(await pairs(a), ["nb1-nb2", "nb1-nb3*"]);
  assert.equal((await post(a, "nb1", "nb3", false)).status, 200);
  assert.deepEqual(await pairs(a), ["nb1-nb2"]);
  assert.equal((await post(a, "nb1", "nope", true)).status, 404);
  assert.equal((await post(a, "nb1", "nb1", true)).status, 404);
  assert.equal((await post(a, "nb1", "nb2")).status, 400);
});

test("gardeners are refused", async () => {
  const g = await gardener("nb-eva@example.com");
  assert.equal((await g.fetch("/api/neighbours")).status, 403);
  assert.equal((await put(g, 2)).status, 403);
  assert.equal((await post(g, "nb1", "nb2", true)).status, 403);
});
