// docs/features/pests.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql, MAIL } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const upload = async (j) => {
  const form = new FormData();
  form.append("file", new Blob([PNG], { type: "image/png" }), "a.png");
  return (await (await j.fetch("/api/files", { method: "POST", body: form })).json()).id;
};
const sq = (id, n, x0) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 140 }, { x: x0 + 2, y: 140 }, { x: x0 + 2, y: 142 }, { x: x0, y: 142 }] }, bed: { number: n, kind: "raised" } });
const clearMail = () => fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
const subjectsTo = async (addr) => {
  await new Promise((r) => setTimeout(r, 600));
  const list = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + addr)}`)).json()).messages ?? [];
  return list.map((m) => m.Subject);
};

test("pest reports: bed, point and garden-wide, photo, confirm, resolve, field-book entry", async () => {
  const a = await admin();
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features: [sq("ps1", "P1", 0), sq("ps2", "P2", 3), sq("ps3", "P3", 60)] }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
  const ua = await gardener("ps-a@example.com");
  const ub = await gardener("ps-b@example.com");
  const uc = await gardener("ps-c@example.com");
  const ud = await gardener("ps-d@example.com");
  const db = sql();
  await db`delete from pest_report`;
  await db`delete from field_entry where bed_id in ('ps1','ps2','ps3')`;
  await db`delete from bed_gardener where bed_id in ('ps1','ps2','ps3')`;
  for (const [bed, who] of [["ps1", "ps-a"], ["ps2", "ps-b"], ["ps3", "ps-c"]]) await db`insert into bed_gardener(bed_id, user_id) select ${bed}, id from "user" where email = ${who + "@example.com"}`;
  await db`delete from notification_pref where user_id in (select id from "user" where email like 'ps-%@example.com')`;
  await db`update "user" set locale = null where email like 'ps-%@example.com'`;
  await db`insert into garden_settings(id) values (1) on conflict (id) do nothing`;
  await db`update garden_settings set default_categories = '{pest,task,pinned,digest}', default_channels = '{email,push}', default_pest_radius_m = 5`;
  const report = (j, b) => j.fetch("/api/pests", json("POST", b));
  const list = async (j) => (await (await j.fetch("/api/pests")).json()).reports;

  // a bed report with a photo alerts the neighbour within the radius, not the far gardener or the reporter
  await clearMail();
  const photo = await upload(ua);
  assert.equal((await report(ua, { scope: "bed", bedId: "ps1", title: "Aphids", note: "on the beans", fileId: photo })).status, 201);
  assert.deepEqual(await subjectsTo("ps-b@example.com"), ["Škodca pri hriadke P1"]);
  assert.equal((await subjectsTo("ps-c@example.com")).length, 0);
  assert.equal((await subjectsTo("ps-a@example.com")).length, 0);

  // a map point alerts by distance to the point (P3 is near it, P2 is not)
  await clearMail();
  assert.equal((await report(ua, { scope: "point", x: 61, y: 141, title: "Moles" })).status, 201);
  assert.deepEqual(await subjectsTo("ps-c@example.com"), ["Škodca pri hriadke P3"]);
  assert.equal((await subjectsTo("ps-b@example.com")).length, 0);

  // garden-wide goes to everybody but the reporter
  await clearMail();
  assert.equal((await report(ua, { scope: "garden", title: "Rodents" })).status, 201);
  for (const who of ["ps-b", "ps-c", "ps-d"]) assert.ok((await subjectsTo(`${who}@example.com`)).includes("Škodca v záhrade: Rodents"), who);
  assert.equal((await subjectsTo("ps-a@example.com")).length, 0);

  // refused: unknown scope or bed, missing coordinates, empty title, someone else's or used photo, no session
  const other = await upload(ub);
  for (const bad of [{ scope: "moon" }, { scope: "bed" }, { scope: "bed", bedId: "nope" }, { scope: "point", x: 1 }, { scope: "garden", title: " " }, { scope: "garden", fileId: other }, { scope: "garden", fileId: photo }])
    assert.equal((await report(ua, { title: "t", ...bad })).status, 400);
  assert.equal((await fetch("http://localhost:3000/api/pests")).status, 401);

  // everyone sees all reports, nobody sees who reported
  const all = await list(ud);
  assert.deepEqual(all.map((r) => r.title).sort(), ["Aphids", "Moles", "Rodents"]);
  assert.ok(all.every((r) => !("authorId" in r) && !("author" in r)));
  assert.equal(all.find((r) => r.title === "Aphids").bedNumber, "P1");
  assert.equal(all.find((r) => r.title === "Moles").x, 61);
  assert.equal(all.find((r) => r.title === "Aphids").mine, false);
  assert.equal((await ud.fetch(`/files/${photo}`)).status, 200);
  const page = await (await ud.fetch("/pests")).text();
  assert.equal((page.match(/data-testid="report"/g) ?? []).length, 3);
  assert.match(await (await ud.fetch("/board")).text(), /data-testid="pests-link"/);

  // others confirm; once each, never the reporter
  const aphids = all.find((r) => r.title === "Aphids").id;
  assert.equal((await ub.fetch(`/api/pests/${aphids}/confirm`, { method: "POST" })).status, 200);
  assert.equal((await ub.fetch(`/api/pests/${aphids}/confirm`, { method: "POST" })).status, 200);
  assert.equal((await uc.fetch(`/api/pests/${aphids}/confirm`, { method: "POST" })).status, 200);
  assert.equal((await ua.fetch(`/api/pests/${aphids}/confirm`, { method: "POST" })).status, 409);
  assert.equal((await ub.fetch("/api/pests/nope/confirm", { method: "POST" })).status, 404);
  const counted = (await list(ub)).find((r) => r.id === aphids);
  assert.deepEqual([counted.confirmations, counted.confirmedByMe], [2, true]);

  // only the reporter or the admin resolves
  assert.equal((await ub.fetch(`/api/pests/${aphids}/resolve`, { method: "PUT" })).status, 403);
  assert.equal((await ua.fetch(`/api/pests/${aphids}/resolve`, { method: "PUT" })).status, 200);
  assert.equal((await ub.fetch("/api/pests/nope/resolve", { method: "PUT" })).status, 404);
  assert.equal((await uc.fetch(`/api/pests/${aphids}/confirm`, { method: "POST" })).status, 409);
  const moles = all.find((r) => r.title === "Moles").id;
  assert.equal((await a.fetch(`/api/pests/${moles}/resolve`, { method: "PUT" })).status, 200);
  const after = await list(ub);
  assert.deepEqual(after.map((r) => [r.title, r.resolved]).sort((x, y) => x[0].localeCompare(y[0])), [["Aphids", true], ["Moles", true], ["Rodents", false]]);
  assert.equal(after[0].title, "Rodents"); // open reports come first
  assert.match(await (await ub.fetch("/pests")).text(), /data-resolved="true"/);

  // a pest entry in the field book can be reported to the garden; without the tick it stays in the book
  const entry = (b) => ua.fetch("/api/beds/ps1/field-book", json("POST", { type: "pests", ...b }));
  assert.equal((await entry({ title: "Private snails" })).status, 201);
  assert.equal((await entry({ title: "Shared slugs", report: true })).status, 201);
  const titles = (await list(ub)).map((r) => r.title);
  assert.ok(titles.includes("Shared slugs") && !titles.includes("Private snails"));
  assert.equal((await ua.fetch("/api/beds/ps1/field-book", json("POST", { type: "care", title: "Water", report: true }))).status, 201);
  assert.ok(!(await list(ub)).some((r) => r.title === "Water"));
  assert.match(await (await ua.fetch("/bed/ps1/book")).text(), /Report to the garden|Nahlásiť záhrade|AddEntry/);
  await db.end();
});
