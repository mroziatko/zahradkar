import { test } from "node:test";
import assert from "node:assert/strict";
import { orderPair, parseMonths, parsePlant } from "./parse.ts";

test("parseMonths keeps 1..12, unique, sorted", () => {
  assert.deepEqual(parseMonths(["4", "3", "3", "0", "13", "x", "2.5"]), [3, 4]);
});

test("parsePlant requires the Latin name and trims", () => {
  const f = new FormData();
  assert.equal(parsePlant(f), null);
  f.set("latin", "  Lactuca   sativa ");
  f.append("sow", "3");
  assert.deepEqual(parsePlant(f), { latin: "Lactuca sativa", nameSk: "", nameEn: "", sowMonths: [3], plantMonths: [] });
});

test("orderPair is symmetric", () => {
  assert.deepEqual(orderPair("b", "a"), orderPair("a", "b"));
});
