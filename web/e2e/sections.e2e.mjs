// docs/features/bed-sections.feature (the split editor is a client component; these cover its page, the sections API and rules)
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, sql } from "./lib.mjs";

const json = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const poly = (id, n, x0, size) => ({ id, type: "bed", shape: { kind: "polygon", points: [{ x: x0, y: 90 }, { x: x0 + size, y: 90 }, { x: x0 + size, y: 90 + size }, { x: x0, y: 90 + size }] }, bed: { number: n, kind: "raised" } });

async function publish(a, features) {
  const { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  assert.equal((await a.fetch("/api/map", json("PUT", { map: { version: 1, features }, baseUpdatedAt: updatedAt }))).status, 200);
  assert.equal((await a.fetch("/api/map/publish", { method: "POST" })).status, 200);
}

test("sections: whole bed first, split, circle, validation, access, reset on redraw", async () => {
  const a = await admin();
  await publish(a, [poly("sx1", "S1", 0, 2), poly("sx2", "S2", 10, 2)]);
  const eva = await gardener("sx-eva@example.com");
  await gardener("sx-jan@example.com");
  const db = sql();
  await db`delete from bed_section where bed_id in ('sx1','sx2')`;
  await db`delete from bed_gardener where bed_id in ('sx1','sx2')`;
  await db`insert into bed_gardener(bed_id, user_id) select 'sx1', id from "user" where email = 'sx-eva@example.com'`;

  // one section: the whole bed
  let page = await (await eva.fetch("/bed/sx1")).text();
  assert.match(page, /A · 4\.0 m²/);
  const { sections } = await (await eva.fetch("/api/beds/sx1/sections")).json();
  assert.equal(sections.length, 1);

  // the split editor opens for the gardener
  const ed = await eva.fetch("/bed/sx1/split");
  assert.equal(ed.status, 200);
  assert.match(await ed.text(), /data-testid="split-editor"/);

  // split in half (as the editor would send it) plus a circle
  const half = (id, x0, x1) => ({ id, shape: { kind: "polygon", points: [{ x: x0, y: 90 }, { x: x1, y: 90 }, { x: x1, y: 92 }, { x: x0, y: 92 }] } });
  const next = [half("sa", 0, 1), half("sb", 1, 2), { id: "sc", shape: { kind: "circle", center: { x: 1.5, y: 91 }, r: 0.3 } }];
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: next }))).status, 200);
  page = await (await eva.fetch("/bed/sx1")).text();
  assert.match(page, /A · 2\.0 m²/);
  assert.match(page, /B · 2\.0 m²/);
  assert.match(page, /C · 0\.3 m²/);

  // refused: outside the bed, no sections, duplicate ids
  const out = [{ id: "sz", shape: { kind: "circle", center: { x: 50, y: 50 }, r: 1 } }];
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: out }))).status, 400);
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: [] }))).status, 400);
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: [next[0], next[0]] }))).status, 400);
  const huge = [{ id: "sh", shape: { kind: "circle", center: { x: 1, y: 91 }, r: 100 } }];
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: huge }))).status, 400, "a circle must fit on the bed");
  assert.equal((await (await eva.fetch("/api/beds/sx1/sections")).json()).sections.length, 3, "refused saves change nothing");

  // section ids are per bed: the same id on another bed is fine, and never touches that bed
  assert.equal((await a.fetch("/api/beds/sx2/sections", json("PUT", { sections: [{ id: "sa", shape: poly("x", "x", 10, 2).shape }] }))).status, 200);
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: next }))).status, 200);
  assert.equal((await (await a.fetch("/api/beds/sx2/sections")).json()).sections.length, 1);
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: [{ id: "sx2-whole", shape: next[0].shape }, next[1]] }))).status, 200);
  assert.equal((await eva.fetch("/api/beds/sx1/sections", json("PUT", { sections: next }))).status, 200);

  // access: a gardener who does not tend the bed gets 404; the admin may edit any bed
  const jan = await gardener("sx-jan@example.com");
  assert.equal((await jan.fetch("/bed/sx1/split")).status, 404);
  assert.equal((await jan.fetch("/api/beds/sx1/sections")).status, 404);
  assert.equal((await jan.fetch("/api/beds/sx1/sections", json("PUT", { sections: next }))).status, 404);
  assert.equal((await a.fetch("/api/beds/sx2/sections")).status, 200);

  // republishing the same shape keeps sections; another shape starts over
  await publish(a, [poly("sx1", "S1", 0, 2), poly("sx2", "S2", 10, 2)]);
  assert.equal((await (await eva.fetch("/api/beds/sx1/sections")).json()).sections.length, 3);
  await publish(a, [poly("sx1", "S1", 0, 3), poly("sx2", "S2", 10, 2)]);
  const after = (await (await eva.fetch("/api/beds/sx1/sections")).json()).sections;
  assert.equal(after.length, 1);
  assert.equal(after[0].shape.points[1].x, 3);
  await db.end();
});
