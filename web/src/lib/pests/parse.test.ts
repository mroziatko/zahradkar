import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReport } from "./parse.ts";

test("bed report needs a bed, point report needs coordinates, garden report neither", () => {
  assert.equal(parseReport({ scope: "bed", title: "Aphids" }), null);
  assert.equal(parseReport({ scope: "bed", title: " Aphids ", bedId: "b1" })?.title, "Aphids");
  assert.equal(parseReport({ scope: "point", title: "Moles", x: 1 }), null);
  assert.equal(parseReport({ scope: "point", title: "Moles", x: "1", y: 2 }), null);
  assert.equal(parseReport({ scope: "point", title: "Moles", x: 1.5, y: 2 })?.x, 1.5);
  assert.equal(parseReport({ scope: "point", title: "Moles", x: 1e9, y: 2 }), null);
  assert.equal(parseReport({ scope: "garden", title: "Rodents", bedId: "b1", x: 3 })?.bedId, null);
});

test("title is required and limited, scope must be known", () => {
  assert.equal(parseReport({ scope: "garden", title: " " }), null);
  assert.equal(parseReport({ scope: "garden", title: "x".repeat(121) }), null);
  assert.equal(parseReport({ scope: "garden", title: "t", note: "x".repeat(1001) }), null);
  assert.equal(parseReport({ scope: "moon", title: "t" }), null);
  assert.equal(parseReport(null), null);
});
