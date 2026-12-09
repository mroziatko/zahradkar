// docs/features/bed-assignments.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const send = (j, method, body) => j.fetch("/api/assignments", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function setup() {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  const map = { version: 1, features: [{ id: "as-bed", type: "bed", shape: { kind: "circle", center: { x: 5, y: 5 }, r: 1 }, bed: { number: "AS1", kind: "raised" } }] };
  assert.equal((await a.fetch("/api/map", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ map, baseUpdatedAt: updatedAt }) })).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const g = await gardener("as-eva@example.com");
  const ov = await (await a.fetch("/api/assignments")).json();
  const eva = ov.people.find((p) => p.email === "as-eva@example.com").id;
  const me = ov.people.find((p) => p.email === (process.env.E2E_ADMIN_EMAIL ?? "admin@hriadka.local")).id;
  return { a, g, eva, me };
}
const linked = async (a, userId) => (await (await a.fetch("/api/assignments")).json()).links.some((l) => l.bedId === "as-bed" && l.userId === userId);

test("assign, assign twice, assign an admin, remove", async () => {
  const { a, eva, me } = await setup();
  await send(a, "DELETE", { bedId: "as-bed", userId: eva });
  assert.equal((await send(a, "POST", { bedId: "as-bed", userId: eva })).status, 200);
  assert.equal((await send(a, "POST", { bedId: "as-bed", userId: eva })).status, 200);
  assert.equal((await send(a, "POST", { bedId: "as-bed", userId: me })).status, 200);
  const ov = await (await a.fetch("/api/assignments")).json();
  assert.equal(ov.links.filter((l) => l.bedId === "as-bed" && l.userId === eva).length, 1);
  assert.ok(await linked(a, me));

  const page = await (await a.fetch("/admin/people")).text();
  assert.match(page, /AS1/, "People page shows the bed");

  await send(a, "DELETE", { bedId: "as-bed", userId: eva });
  assert.ok(!(await linked(a, eva)));
  const db = sql();
  const [{ n }] = await db`select count(*)::int n from bed where id = 'as-bed' and active`;
  await db.end();
  assert.equal(n, 1, "the bed stays");
  await send(a, "DELETE", { bedId: "as-bed", userId: me });
});

test("unknown beds and users are rejected, gardeners are refused", async () => {
  const { a, g, eva } = await setup();
  assert.equal((await send(a, "POST", { bedId: "nope", userId: eva })).status, 404);
  assert.equal((await send(a, "POST", { bedId: "as-bed", userId: "nope" })).status, 404);
  assert.equal((await send(a, "POST", { bedId: "as-bed" })).status, 400);
  assert.equal((await g.fetch("/api/assignments")).status, 403);
  assert.equal((await send(g, "POST", { bedId: "as-bed", userId: eva })).status, 403);
});
