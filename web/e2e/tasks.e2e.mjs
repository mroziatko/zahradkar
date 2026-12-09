// docs/features/tasks.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("tasks: create, claim, release, complete per occurrence, assign, delete", async () => {
  const a = await admin();
  const eva = await gardener("tk-eva@example.com");
  const ida = await gardener("tk-ida@example.com");
  const db = sql();
  await db`delete from task`;
  const lists = async (j) => (await (await j.fetch("/api/tasks")).json());
  const titles = (l) => l.map((t) => t.title);

  // admin creates; validation and access
  assert.equal((await a.fetch("/api/tasks", json("POST", { title: "Water herbs", recurrence: "weekly" }))).status, 201);
  assert.equal((await a.fetch("/api/tasks", json("POST", { title: " ", recurrence: "weekly" }))).status, 400);
  assert.equal((await a.fetch("/api/tasks", json("POST", { title: "x", recurrence: "yearly" }))).status, 400);
  assert.equal((await eva.fetch("/api/tasks", json("POST", { title: "x", recurrence: "daily" }))).status, 403);
  assert.equal((await fetch("http://localhost:3000/api/tasks")).status, 401);
  const [{ id }] = await db`select id from task where title = 'Water herbs'`;
  assert.deepEqual(titles((await lists(eva)).open), ["Water herbs"]);
  assert.match(await (await a.fetch("/admin/tasks")).text(), /Water herbs/);
  assert.equal((await eva.fetch("/admin/tasks")).status, 307);

  // claim: moves to Mine, hidden from others, second claim conflicts
  assert.equal((await eva.fetch(`/api/tasks/${id}/claim`, { method: "POST" })).status, 200);
  assert.equal((await ida.fetch(`/api/tasks/${id}/claim`, { method: "POST" })).status, 409);
  assert.equal((await eva.fetch(`/api/tasks/nope/claim`, { method: "POST" })).status, 404);
  const e = await lists(eva), i = await lists(ida);
  assert.deepEqual([titles(e.mine), titles(e.open)], [["Water herbs"], []]);
  assert.deepEqual([titles(i.mine), titles(i.open)], [[], []]);
  assert.match(await (await eva.fetch("/tasks")).text(), /Water herbs/);

  // only the assignee completes; once per period
  assert.equal((await ida.fetch(`/api/tasks/${id}/complete`, { method: "POST" })).status, 403);
  assert.equal((await ida.fetch(`/api/tasks/${id}/claim`, { method: "DELETE" })).status, 409);
  assert.equal((await eva.fetch(`/api/tasks/${id}/complete`, { method: "POST" })).status, 200);
  assert.equal((await eva.fetch(`/api/tasks/${id}/complete`, { method: "POST" })).status, 409);
  assert.equal((await lists(eva)).mine[0].done, true);

  // a later occurrence is open again
  await db`update task_completion set period = '2000-W01' where task_id = ${id}`;
  assert.equal((await lists(eva)).mine[0].done, false);

  // release, then anyone completes an unassigned task
  assert.equal((await eva.fetch(`/api/tasks/${id}/claim`, { method: "DELETE" })).status, 200);
  assert.deepEqual(titles((await lists(ida)).open), ["Water herbs"]);
  assert.equal((await ida.fetch(`/api/tasks/${id}/complete`, { method: "POST" })).status, 200);

  // admin assigns, unassigns, deletes; gardeners cannot
  const [{ uid }] = await db`select id as uid from "user" where email = 'tk-ida@example.com'`;
  assert.equal((await eva.fetch(`/api/tasks/${id}`, json("PUT", { assigneeId: uid }))).status, 403);
  assert.equal((await a.fetch(`/api/tasks/${id}`, json("PUT", { assigneeId: 5 }))).status, 400);
  assert.equal((await a.fetch(`/api/tasks/${id}`, json("PUT", { assigneeId: "nope" }))).status, 404);
  assert.equal((await a.fetch(`/api/tasks/${id}`, json("PUT", { assigneeId: uid }))).status, 200);
  assert.deepEqual(titles((await lists(ida)).mine), ["Water herbs"]);
  assert.equal((await a.fetch(`/api/tasks/${id}`, json("PUT", { assigneeId: null }))).status, 200);
  assert.equal((await eva.fetch(`/api/tasks/${id}`, { method: "DELETE" })).status, 403);
  assert.equal((await a.fetch(`/api/tasks/${id}`, { method: "DELETE" })).status, 200);
  assert.equal((await a.fetch(`/api/tasks/${id}`, { method: "DELETE" })).status, 404);
  assert.deepEqual((await lists(eva)).open, []);
  await db.end();
});
