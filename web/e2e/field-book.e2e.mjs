// docs/features/field-book.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const upload = async (j) => {
  const form = new FormData();
  form.append("file", new Blob([PNG], { type: "image/png" }), "a.png");
  return (await (await j.fetch("/api/files", { method: "POST", body: form })).json()).id;
};
const sq = (id, n, x0) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 80 }, { x: x0 + 2, y: 80 }, { x: x0 + 2, y: 82 }, { x: x0, y: 82 }] }, bed: { number: n, kind: "raised" } });

test("field book: entries, filters, photo access, plan confirmation, former gardener", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features: [sq("fb1", "F1", 0)] }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const eva = await gardener("fb-eva@example.com");
  const ida = await gardener("fb-ida@example.com");
  const jan = await gardener("fb-jan@example.com");
  const db = sql();
  await db`delete from field_entry where bed_id = 'fb1'`;
  await db`delete from planting where bed_id = 'fb1'`;
  await db`delete from bed_gardener where bed_id = 'fb1'`;
  await db`insert into bed_gardener(bed_id, user_id) select 'fb1', id from "user" where email in ('fb-eva@example.com', 'fb-ida@example.com')`;
  await db`update "user" set display_name = 'Eva Zelena' where email = 'fb-eva@example.com'`;
  const half = (id, x0, x1) => ({ id, shape: { kind: "polygon", points: [{ x: x0, y: 80 }, { x: x1, y: 80 }, { x: x1, y: 82 }, { x: x0, y: 82 }] } });
  assert.equal((await eva.fetch("/api/beds/fb1/sections", json("PUT", { sections: [half("fa", 0, 1), half("fb", 1, 2)] }))).status, 200);
  const url = "/api/beds/fb1/field-book";

  // add entries (one with a photo) and read the timeline
  assert.equal((await eva.fetch(url, json("POST", { type: "care", title: "Compost", note: "all over", sectionId: "fa" }))).status, 201);
  const fileId = await upload(eva);
  assert.equal((await eva.fetch(url, json("POST", { type: "pests", title: "Aphids", sectionId: "fb", fileId }))).status, 201);
  const { entries } = await (await ida.fetch(url)).json();
  assert.deepEqual(entries.map((e) => e.title), ["Aphids", "Compost"]);
  assert.equal(entries[0].author, "Eva Zelena");
  const page = await (await ida.fetch("/bed/fb1/book")).text();
  assert.equal((page.match(/data-testid="entry"/g) ?? []).length, 2);
  assert.match(page, /Eva Zelena/);
  assert.match(page, new RegExp(`/files/${fileId}`));

  // filters
  assert.deepEqual((await (await ida.fetch(`${url}?type=care`)).json()).entries.map((e) => e.title), ["Compost"]);
  assert.deepEqual((await (await ida.fetch(`${url}?section=fb`)).json()).entries.map((e) => e.title), ["Aphids"]);
  assert.equal(((await (await ida.fetch("/bed/fb1/book?type=harvest")).text()).match(/data-testid="entry"/g) ?? []).length, 0);

  // photo access: co-gardener and admin yes, outsider no
  assert.equal((await ida.fetch(`/files/${fileId}`)).status, 200);
  assert.equal((await a.fetch(`/files/${fileId}`)).status, 200);
  assert.equal((await jan.fetch(`/files/${fileId}`)).status, 404);

  // refused: unknown type, empty title, unknown section, someone else's or already used photo
  const idaFile = await upload(ida);
  for (const bad of [{ type: "x" }, { title: " " }, { sectionId: "nope" }, { fileId: idaFile }, { fileId }, { type: "care", plantingId: "p" }])
    assert.equal((await eva.fetch(url, json("POST", { type: "care", title: "t", ...bad }))).status, 400);

  // a planting entry confirms a plan
  const [{ id: plantId }] = await db`select id from plant where status = 'approved' limit 1`;
  const year = new Date().getFullYear();
  assert.equal((await eva.fetch("/api/beds/fb1/plantings", json("POST", { sectionId: "fa", plantId, season: year, status: "planned" }))).status, 200);
  const [{ id: plantingId }] = await db`select id from planting where bed_id = 'fb1'`;
  assert.equal((await eva.fetch(url, json("POST", { type: "planting", title: "Planted", plantingId }))).status, 201);
  assert.equal((await db`select status from planting where id = ${plantingId}`)[0].status, "planted");

  // outsider gets 404
  assert.equal((await jan.fetch(url)).status, 404);
  assert.equal((await jan.fetch(url, json("POST", { type: "care", title: "t" }))).status, 404);
  assert.equal((await jan.fetch("/bed/fb1/book")).status, 404);

  // a photo not attached to any entry: only its uploader and the admin
  const loose = await upload(eva);
  assert.equal((await eva.fetch(`/files/${loose}`)).status, 200);
  assert.equal((await a.fetch(`/files/${loose}`)).status, 200);
  assert.equal((await ida.fetch(`/files/${loose}`)).status, 404);

  // the same photo posted twice in parallel is attached once
  const race = await Promise.all([1, 2].map((n) => eva.fetch(url, json("POST", { type: "care", title: "race" + n, fileId: loose }))));
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 400]);

  // the admin may write too
  assert.equal((await a.fetch(url, json("POST", { type: "harvest", title: "Admin note", sectionId: "fa" }))).status, 201);

  // a new tenant sees earlier tenants only as "former gardener", and the old one loses access (ADR-0007, ADR-0009)
  await db`delete from bed_gardener where bed_id = 'fb1' and user_id = (select id from "user" where email = 'fb-eva@example.com')`;
  await db`insert into bed_gardener(bed_id, user_id) select 'fb1', id from "user" where email = 'fb-jan@example.com'`;
  const seen = (await (await jan.fetch(url)).json()).entries;
  assert.ok(seen.length >= 4);
  assert.ok(seen.every((x) => x.author !== "Eva Zelena"));
  assert.equal(seen.find((x) => x.title === "Aphids").author, null);
  const janPage = await (await jan.fetch("/bed/fb1/book")).text();
  assert.doesNotMatch(janPage, /Eva Zelena/);
  assert.match(janPage, /Former gardener|Bývalý pestovateľ/);
  assert.equal((await jan.fetch(`/files/${fileId}`)).status, 200);
  assert.equal((await eva.fetch(url)).status, 404);
  assert.equal((await eva.fetch(`/files/${fileId}`)).status, 404);

  // deleting the author keeps the entries as "former gardener"
  await db`delete from "user" where email = 'fb-eva@example.com'`;
  const after = (await (await ida.fetch(url)).json()).entries;
  assert.ok(after.length >= 5);
  assert.ok(after.every((e) => e.author === null));
  assert.match(await (await ida.fetch("/bed/fb1/book")).text(), /Former gardener|Bývalý pestovateľ/);
  await db.end();
});
