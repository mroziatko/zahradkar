import { test } from "node:test";
import assert from "node:assert/strict";
import { area, edgeLengths, perimeter, polygonArea, scaleFactorFromEdge, scaleMap } from "./geometry.ts";
import { validateMap } from "./validate.ts";
import type { Feature, GardenMap } from "./types.ts";

const rect = (w: number, h: number) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test("area and perimeter of a 1.5 × 4 m bed", () => {
  close(polygonArea(rect(1.5, 4)), 6);
  close(perimeter({ kind: "polygon", points: rect(1.5, 4) }), 11);
  assert.deepEqual(edgeLengths(rect(1.5, 4)), [1.5, 4, 1.5, 4]);
});

test("area does not depend on winding", () => {
  close(polygonArea(rect(2, 3).reverse()), 6);
});

test("area of an L-shaped (concave) polygon", () => {
  const l = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 3 }, { x: 0, y: 3 }];
  close(polygonArea(l), 6);
});

test("circle, point and line", () => {
  close(area({ kind: "circle", center: { x: 0, y: 0 }, r: 1 }), Math.PI);
  assert.equal(area({ kind: "point", at: { x: 1, y: 1 } }), 0);
  close(perimeter({ kind: "line", points: [{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }], width: 1 }), 11);
});

test("scale from a known edge turns drawn units into metres", () => {
  // The admin drew the outline 200 units wide and knows that edge is 38.6 m.
  const f = scaleFactorFromEdge({ x: 0, y: 0 }, { x: 200, y: 0 }, 38.6);
  const map: GardenMap = {
    version: 1,
    features: [
      { id: "o", type: "outline", shape: { kind: "polygon", points: rect(200, 100) } },
      { id: "t", type: "tree", shape: { kind: "circle", center: { x: 50, y: 50 }, r: 10 } },
      { id: "p", type: "path", shape: { kind: "line", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], width: 5 } },
    ],
    underlay: { fileId: "f", x: 10, y: 10, width: 200, rotation: 3, opacity: 0.5 },
  };
  const scaled = scaleMap(map, f);
  const [outline, tree, path] = scaled.features.map((x) => x.shape);
  close(edgeLengths((outline as { points: { x: number; y: number }[] }).points)[0], 38.6);
  close((tree as { r: number }).r, 1.93);
  close((path as { width: number }).width, 0.965);
  close(scaled.underlay!.width, 38.6);
  assert.equal(scaled.underlay!.rotation, 3);
  assert.throws(() => scaleFactorFromEdge({ x: 1, y: 1 }, { x: 1, y: 1 }, 5));
});

const bed = (id: string, number: string): Feature => ({ id, type: "bed", shape: { kind: "polygon", points: rect(1.5, 4) }, bed: { number, kind: "raised" } });

test("a valid map passes", () => {
  assert.deepEqual(validateMap({ version: 1, features: [bed("a", "B4"), bed("b", "B5")] }), []);
});

test("validation catches bad input from the browser", () => {
  const errs = (m: unknown) => validateMap(m).join(" | ");
  assert.match(errs({ version: 1, features: [bed("a", "B4"), bed("b", "b4")] }), /used twice/);
  assert.match(errs({ version: 1, features: [bed("a", "B4"), bed("a", "B5")] }), /duplicate id/);
  assert.match(errs({ version: 1, features: [{ id: "x", type: "path", shape: { kind: "polygon", points: rect(1, 1) } }] }), /can't be a polygon/);
  assert.match(errs({ version: 1, features: [{ id: "x", type: "bed", shape: { kind: "circle", center: { x: 0, y: 0 }, r: 1 } }] }), /needs a number/);
  assert.match(errs({ version: 1, features: [{ id: "x", type: "tree", shape: { kind: "point", at: { x: Infinity, y: 0 } } }] }), /bad shape/);
  assert.match(errs({ version: 1, features: [{ id: "x", type: "tree", shape: { kind: "point", at: { x: 0, y: 0 } }, bed: { number: "1", kind: "raised" } }] }), /only beds/);
  assert.match(errs({ version: 2, features: [] }), /not a map/);
  assert.match(errs({ version: 1, features: [{ id: "o1", type: "outline", shape: { kind: "polygon", points: rect(9, 9) } }, { id: "o2", type: "outline", shape: { kind: "polygon", points: rect(9, 9) } }] }), /one garden outline/);
});
