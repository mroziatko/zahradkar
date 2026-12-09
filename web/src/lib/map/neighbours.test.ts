import { test } from "node:test";
import assert from "node:assert/strict";
import { shapeDistance } from "./geometry.ts";
import { autoPairs, effectivePairs } from "./neighbours.ts";
import type { Shape } from "./types.ts";

const rect = (x: number, y: number, w: number, h: number): Shape => ({ kind: "polygon", points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }] });
const circle = (x: number, y: number, r: number): Shape => ({ kind: "circle", center: { x, y }, r });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("distance between polygons is the gap between edges", () => {
  near(shapeDistance(rect(0, 0, 1, 1), rect(2.5, 0, 1, 1)), 1.5);
  near(shapeDistance(rect(0, 0, 1, 1), rect(2, 2, 1, 1)), Math.SQRT2);
});
test("touching, overlapping and nested shapes are 0 apart", () => {
  assert.equal(shapeDistance(rect(0, 0, 1, 1), rect(1, 0, 1, 1)), 0);
  assert.equal(shapeDistance(rect(0, 0, 2, 2), rect(1, 1, 2, 2)), 0);
  assert.equal(shapeDistance(rect(0, 0, 4, 4), rect(1, 1, 1, 1)), 0);
  const plus: Shape = { kind: "polygon", points: [{ x: 0, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 0, y: 2 }] };
  assert.equal(shapeDistance(plus, { kind: "polygon", points: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 3 }, { x: 1, y: 3 }] }), 0);
});
test("circles", () => {
  near(shapeDistance(circle(0, 0, 1), circle(5, 0, 1)), 3);
  near(shapeDistance(circle(0, 0, 1), rect(3, -1, 1, 2)), 2);
  assert.equal(shapeDistance(circle(0, 0, 1), circle(1, 0, 1)), 0);
  assert.equal(shapeDistance(circle(1, 1, 0.1), rect(0, 0, 4, 4)), 0);
});
test("threshold is inclusive and overrides win", () => {
  const beds = [{ id: "a", shape: rect(0, 0, 1, 1) }, { id: "b", shape: rect(2.5, 0, 1, 1) }, { id: "c", shape: rect(10, 0, 1, 1) }];
  assert.deepEqual(autoPairs(beds, 1.5), [["a", "b"]]);
  assert.deepEqual(autoPairs(beds, 1.4), []);
  const auto = autoPairs(beds, 1.5);
  assert.deepEqual(effectivePairs(auto, [{ a: "b", b: "a", neighbour: false }]), []);
  assert.deepEqual(effectivePairs(auto, [{ a: "c", b: "a", neighbour: true }]), [["a", "b"], ["a", "c"]]);
});

test("neighbourIds lists neighbours of my beds, not my own", async () => {
  const { neighbourIds } = await import("./neighbours.ts");
  const pairs = [{ a: "1", b: "2" }, { a: "2", b: "3" }, { a: "1", b: "4" }, { a: "5", b: "6" }];
  assert.deepEqual([...neighbourIds(pairs, new Set(["1", "2"]))].sort(), ["3", "4"]);
  assert.equal(neighbourIds(pairs, new Set()).size, 0);
});
