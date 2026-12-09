import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEntry } from "./field-book-parse.ts";

test("parseEntry accepts a valid entry and trims", () => {
  assert.deepEqual(parseEntry({ type: "care", title: " Water ", sectionId: "a" }, ["a"]), { type: "care", title: "Water", note: "", sectionId: "a", fileId: null, plantingId: null });
});

test("parseEntry refuses bad input", () => {
  for (const bad of [null, { type: "x", title: "t" }, { type: "care", title: " " }, { type: "care", title: "x".repeat(121) },
    { type: "care", title: "t", note: "n".repeat(1001) }, { type: "care", title: "t", sectionId: "zz" }, { type: "care", title: "t", plantingId: "p" }])
    assert.equal(parseEntry(bad, ["a"]), null);
  assert.ok(parseEntry({ type: "planting", title: "t", plantingId: "p" }, []));
});
