// docs/features/board.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("board: display name, posts, categories, pinning, comments, former gardener", async () => {
  const a = await admin();
  const eva = await gardener("bd-eva@example.com");
  const ida = await gardener("bd-ida@example.com");
  const db = sql();
  await db`delete from post`;
  await db`update "user" set display_name = null where email in ('bd-eva@example.com', 'bd-ida@example.com')`;
  const post = (j, b) => j.fetch("/api/board", json("POST", b));

  // a display name is needed first
  assert.equal((await eva.fetch("/board")).status, 200);
  assert.equal((await post(eva, { category: "exchange", title: "Seeds" })).status, 409);
  assert.equal((await eva.fetch("/api/display-name", json("PUT", { displayName: " " }))).status, 400);
  assert.equal((await eva.fetch("/api/display-name", json("PUT", { displayName: "Eva Zelena" }))).status, 200);
  assert.equal((await ida.fetch("/api/display-name", json("PUT", { displayName: "Ida" }))).status, 200);

  // posts and validation
  assert.equal((await post(eva, { category: "exchange", title: "Seeds", body: "tomatoes" })).status, 201);
  assert.equal((await post(ida, { category: "operations", title: "Water off" })).status, 201);
  for (const bad of [{ category: "x", title: "t" }, { category: "community", title: " " }])
    assert.equal((await post(eva, bad)).status, 400);
  assert.equal((await fetch("http://localhost:3000/api/board")).status, 401);

  // categories filter, authors by display name
  const all = (await (await ida.fetch("/api/board")).json()).posts;
  assert.deepEqual(all.map((p) => p.title), ["Water off", "Seeds"]);
  assert.deepEqual((await (await ida.fetch("/api/board?category=exchange")).json()).posts.map((p) => p.author), ["Eva Zelena"]);
  const page = await (await ida.fetch("/board")).text();
  assert.equal((page.match(/data-testid="post"/g) ?? []).length, 2);
  assert.match(page, /Eva Zelena/);

  // only the admin pins; pinned first
  const seeds = all.find((p) => p.title === "Seeds").id;
  assert.equal((await eva.fetch(`/api/board/${seeds}/pin`, json("PUT", { pinned: true }))).status, 403);
  assert.equal((await a.fetch(`/api/board/${seeds}/pin`, json("PUT", { pinned: "x" }))).status, 400);
  assert.equal((await a.fetch(`/api/board/${seeds}/pin`, json("PUT", { pinned: true }))).status, 200);
  assert.equal((await (await ida.fetch("/api/board")).json()).posts[0].title, "Seeds");
  assert.equal((await a.fetch(`/api/board/nope/pin`, json("PUT", { pinned: true }))).status, 404);

  // comments
  const c = (j, id, body) => j.fetch(`/api/board/${id}/comments`, json("POST", { body }));
  assert.equal((await c(ida, seeds, "Please keep some for me")).status, 201);
  assert.equal((await c(ida, seeds, " ")).status, 400);
  assert.equal((await c(ida, "nope", "x")).status, 404);
  const withComment = (await (await eva.fetch("/api/board")).json()).posts[0];
  assert.deepEqual(withComment.comments.map((x) => [x.author, x.body]), [["Ida", "Please keep some for me"]]);
  assert.match(await (await eva.fetch("/board")).text(), /Please keep some for me/);

  // deleting the author shows the post as "former gardener"
  await db`delete from "user" where email = 'bd-eva@example.com'`;
  const after = (await (await ida.fetch("/api/board")).json()).posts.find((p) => p.title === "Seeds");
  assert.equal(after.author, null);
  assert.match(await (await ida.fetch("/board")).text(), /Former gardener|Bývalý pestovateľ/);
  await db.end();
});
