// docs/features/map-editor.feature (the editor itself is a client component; these cover its page, access rules
// and the draft + underlay + publish flow it drives through the API)
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, jar } from "./lib.mjs";

const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const json = (body) => ({ method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("only admins open the editor page", async () => {
  const res = await (await admin()).fetch("/admin/map");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /data-testid="map-editor"/);

  const g = await gardener();
  const denied = await g.fetch("/admin/map");
  assert.equal(denied.status, 307);
  assert.equal(new URL(denied.headers.get("location"), "http://x").pathname, "/");
  assert.equal(new URL((await jar().fetch("/admin/map")).headers.get("location"), "http://x").pathname, "/login");
});

test("a draft with a photo underlay and every shape kind saves and publishes", async () => {
  const a = await admin();
  const form = new FormData();
  form.append("file", new Blob([PNG], { type: "image/png" }), "plan.png");
  const { id: fileId } = await (await a.fetch("/api/files", { method: "POST", body: form })).json();

  let { updatedAt } = await (await a.fetch("/api/map?draft")).json();
  const map = {
    version: 1,
    underlay: { fileId, x: 0, y: 0, width: 30, rotation: 0, opacity: 0.5 },
    features: [
      { id: "ed-bed", type: "bed", shape: { kind: "circle", center: { x: 5, y: 5 }, r: 1 }, bed: { number: "ED1", kind: "flower" } },
      { id: "ed-tree", type: "tree", shape: { kind: "point", at: { x: 9, y: 3 } }, label: "lipa" },
      { id: "ed-path", type: "path", shape: { kind: "line", points: [{ x: 0, y: 0 }, { x: 4, y: 2 }], width: 1.2 } },
    ],
  };
  let res = await a.fetch("/api/map", json({ map, baseUpdatedAt: updatedAt }));
  assert.equal(res.status, 200);
  const reread = await (await a.fetch("/api/map?draft")).json();
  assert.equal(reread.map.underlay.fileId, fileId);

  res = await a.fetch("/api/map/publish", { method: "POST" });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).beds, 1);
  const g = await gardener();
  assert.equal((await g.fetch(`/files/${fileId}`)).status, 200, "gardeners can load the underlay");
});

test("a locked object is saved with the draft; a lock that isn't true or false is refused", async () => {
  const a = await admin();
  const { updatedAt, map } = await (await a.fetch("/api/map?draft")).json();
  const lockedTree = { id: "ed-locked", type: "tree", shape: { kind: "point", at: { x: 2, y: 2 } }, locked: true };
  const bad = await a.fetch("/api/map", json({ map: { ...map, features: [...map.features, { ...lockedTree, locked: "yes" }] }, baseUpdatedAt: updatedAt }));
  assert.equal(bad.status, 400);
  const res = await a.fetch("/api/map", json({ map: { ...map, features: [...map.features.filter((f) => f.id !== lockedTree.id), lockedTree] }, baseUpdatedAt: updatedAt }));
  assert.equal(res.status, 200);
  const reread = await (await a.fetch("/api/map?draft")).json();
  assert.equal(reread.map.features.find((f) => f.id === lockedTree.id).locked, true);
});
