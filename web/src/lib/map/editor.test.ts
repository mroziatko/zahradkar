import { test } from "node:test";
import assert from "node:assert/strict";
import { changeType, fitView, handles, insertMidpoint, moveHandle, nextBedNumber, panView, parseNumber, push, rectangle, redo, removePoint, replace, setEdgeLength, startHistory, typesFor, undo, zoomView } from "./editor.ts";
import { distance, edgeLengths } from "./geometry.ts";
import { validateMap } from "./validate.ts";
import type { GardenMap } from "./types.ts";

test("zooming keeps the anchor point in place; panning moves by a share of the view", () => {
  const v = { x: 0, y: 0, w: 30, h: 20 };
  const z = zoomView(v, 2, { x: 6, y: 4 });
  assert.deepEqual(z, { x: 3, y: 2, w: 15, h: 10 });
  assert.deepEqual(zoomView(v, 2), { x: 7.5, y: 5, w: 15, h: 10 });
  assert.equal(zoomView(v, 1000).w, 2);
  assert.deepEqual(panView(v, 0.1, -0.5), { x: 3, y: -10, w: 30, h: 20 });
});

test("a locked flag must be a boolean", () => {
  const f = { id: "a", type: "tree", shape: { kind: "point", at: { x: 1, y: 1 } } };
  assert.deepEqual(validateMap({ version: 1, features: [{ ...f, locked: true }] }), []);
  assert.equal(validateMap({ version: 1, features: [{ ...f, locked: "yes" }] }).length, 1);
});

test("undo and redo walk the history; a new step clears redo; replace adds no step", () => {
  let h = startHistory(1);
  h = push(h, 2); h = replace(push(h, 3), 4);
  assert.deepEqual([h.past, h.present], [[1, 2], 4]);
  h = undo(undo(h));
  assert.equal(h.present, 1);
  assert.equal(undo(h), h);
  h = redo(h);
  assert.equal(h.present, 2);
  h = push(h, 9);
  assert.equal(redo(h), h);
});

test("setting an edge length moves only that edge's end point", () => {
  const sq = rectangle({ x: 0, y: 0 }, { x: 1.5, y: 4 });
  const next = setEdgeLength(sq, 0, 2.5);
  assert.equal(edgeLengths(next)[0], 2.5);
  assert.deepEqual(next[0], sq[0]);
  assert.equal(setEdgeLength(sq, 0, -1), sq);
  assert.equal(setEdgeLength(sq, 0, NaN), sq);
  // closing edge of a polygon wraps to point 0
  const last = setEdgeLength(sq, 3, 7);
  assert.ok(Math.abs(distance(last[3], last[0]) - 7) < 1e-6);
});

test("insert and remove points", () => {
  const sq = rectangle({ x: 0, y: 0 }, { x: 2, y: 2 });
  const more = insertMidpoint(sq, 3);
  assert.equal(more.length, 5);
  assert.deepEqual(more[4], { x: 0, y: 1 });
  assert.equal(removePoint(more, 4, 3).length, 4);
  assert.equal(removePoint(sq.slice(0, 3), 0, 3).length, 3);
});

test("handles: dragging a circle's second handle sets the radius", () => {
  const c = { kind: "circle", center: { x: 1, y: 1 }, r: 1 } as const;
  assert.equal(handles(c).length, 2);
  const bigger = moveHandle(c, 1, { x: 4, y: 1 });
  assert.equal(bigger.kind === "circle" && bigger.r, 3);
});

test("bed numbers and types", () => {
  const map: GardenMap = { version: 1, features: [{ id: "a", type: "bed", shape: { kind: "point", at: { x: 0, y: 0 } }, bed: { number: "b1", kind: "raised" } }] };
  assert.equal(nextBedNumber(map), "B2");
  assert.equal(typesFor("polygon")[0], "bed");
  assert.deepEqual(typesFor("line").sort(), ["path", "water"]);
  const tree = changeType(map, map.features[0], "tree");
  assert.equal(tree.bed, undefined);
  assert.equal(changeType(map, tree, "bed").bed?.number, "B2");
});

test("a map built by the editor helpers passes server validation; fitView covers it", () => {
  const map: GardenMap = { version: 1, features: [{ id: "x", type: "bed", shape: { kind: "polygon", points: rectangle({ x: 5, y: 5 }, { x: 8, y: 9 }) }, bed: { number: "B1", kind: "ground" } }] };
  assert.deepEqual(validateMap(map), []);
  const v = fitView(map);
  assert.ok(v.x < 5 && v.x + v.w > 8 && v.y < 5 && v.y + v.h > 9);
});

test("parseNumber accepts a decimal comma", () => {
  assert.equal(parseNumber("4,3"), 4.3);
  assert.ok(Number.isNaN(parseNumber("abc")));
});
