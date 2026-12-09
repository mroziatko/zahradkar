import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePlanting } from "./planting-parse.ts";

const ok = { sectionId: "a", plantId: "p", season: 2026, status: "planted" };

test("parsePlanting accepts this season planted or planned and next season planned", () => {
  assert.deepEqual(parsePlanting(ok, 2026, ["a"]), ok);
  assert.ok(parsePlanting({ ...ok, status: "planned" }, 2026, ["a"]));
  assert.ok(parsePlanting({ ...ok, season: 2027, status: "planned" }, 2026, ["a"]));
});

test("parsePlanting refuses unknown sections, far seasons, planted next season, bad status", () => {
  assert.equal(parsePlanting(ok, 2026, ["b"]), null);
  assert.equal(parsePlanting({ ...ok, season: 2028 }, 2026, ["a"]), null);
  assert.equal(parsePlanting({ ...ok, season: 2027 }, 2026, ["a"]), null);
  assert.equal(parsePlanting({ ...ok, status: "x" }, 2026, ["a"]), null);
  assert.equal(parsePlanting({ ...ok, plantId: "" }, 2026, ["a"]), null);
  assert.equal(parsePlanting(null, 2026, ["a"]), null);
});
