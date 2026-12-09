import { test } from "node:test";
import assert from "node:assert/strict";
import { parseComment, parseDisplayName, parsePost } from "./parse.ts";

test("parsePost trims and validates", () => {
  assert.deepEqual(parsePost({ category: "exchange", title: " Seeds ", body: "x" }), { category: "exchange", title: "Seeds", body: "x" });
  for (const bad of [null, { category: "x", title: "t" }, { category: "exchange", title: " " }, { category: "exchange", title: "t".repeat(121) }, { category: "exchange", title: "t", body: "b".repeat(2001) }])
    assert.equal(parsePost(bad), null);
});

test("parseComment and parseDisplayName", () => {
  assert.equal(parseComment({ body: " hi " }), "hi");
  assert.equal(parseComment({ body: " " }), null);
  assert.equal(parseComment({ body: "x".repeat(1001) }), null);
  assert.equal(parseDisplayName({ displayName: " Eva " }), "Eva");
  assert.equal(parseDisplayName({ displayName: "" }), null);
  assert.equal(parseDisplayName({ displayName: "x".repeat(41) }), null);
});
