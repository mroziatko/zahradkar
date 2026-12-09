import { test } from "node:test";
import assert from "node:assert/strict";
import { sectionLetter, splitPolygon, validateSections } from "./sections.ts";
import { polygonArea } from "./geometry.ts";
import type { Shape } from "./types.ts";

const sq: Shape = { kind: "polygon", points: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }] };

test("a vertical line splits a square into two halves of the same total area", () => {
  const parts = splitPolygon(sq.kind === "polygon" ? sq.points : [], { x: 1, y: -5 }, { x: 1, y: 5 })!;
  assert.deepEqual(parts.map(polygonArea), [2, 2]);
});

test("a slanted line splits unevenly and a missing line returns null", () => {
  const pts = sq.kind === "polygon" ? sq.points : [];
  const [a, b] = splitPolygon(pts, { x: 0, y: 0 }, { x: 2, y: 1 })!;
  assert.equal(polygonArea(a) + polygonArea(b), 4);
  assert.equal(splitPolygon(pts, { x: 5, y: 0 }, { x: 5, y: 1 }), null);
  assert.equal(splitPolygon(pts, { x: 0, y: 0 }, { x: 2, y: 0 }), null); // along an edge
});

test("sections must lie on the bed, have unique ids and a sensible count", () => {
  const ok = [{ id: "a", shape: sq }, { id: "b", shape: { kind: "circle", center: { x: 1, y: 1 }, r: 0.5 } }];
  assert.deepEqual(validateSections(ok, sq), []);
  assert.ok(validateSections([], sq).length);
  assert.ok(validateSections([ok[0], ok[0]], sq).length);
  assert.ok(validateSections([{ id: "c", shape: { kind: "circle", center: { x: 9, y: 9 }, r: 1 } }], sq).length);
  assert.ok(validateSections([{ id: "c", shape: { kind: "point", at: { x: 1, y: 1 } } }], sq).length);
  assert.equal(sectionLetter(0) + sectionLetter(2), "AC");
});

test("a circle must fit on the bed, not just have its centre there", () => {
  const c = (x: number, y: number, r: number) => [{ id: "c", shape: { kind: "circle" as const, center: { x, y }, r } }];
  assert.ok(validateSections(c(1, 1, 100), sq).length, "huge circle on a polygon bed");
  assert.ok(validateSections(c(1.9, 1, 0.5), sq).length, "circle overlapping the edge");
  assert.deepEqual(validateSections(c(1, 1, 1), sq), []);
  const round: Shape = { kind: "circle", center: { x: 0, y: 0 }, r: 2 };
  assert.deepEqual(validateSections(c(1, 0, 1), round), []);
  assert.ok(validateSections(c(1, 0, 1.5), round).length, "circle bed, section pokes out");
  assert.ok(validateSections([{ id: "p", shape: { kind: "polygon", points: [{ x: 0, y: 0 }, { x: 2.5, y: 0 }, { x: 2.5, y: 2 }] } }], sq).length, "polygon point just outside");
  const ell: Shape = { kind: "polygon", points: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 4 }, { x: 0, y: 4 }] };
  assert.deepEqual(validateSections(c(0.5, 3, 0.4), ell), []);
  assert.ok(validateSections(c(3, 3, 0.4), ell).length, "centre in the notch of a concave bed");
});
