import { test } from "node:test";
import assert from "node:assert/strict";
import { fitOf, pairMap, suggest } from "./suggest.ts";

const pairs = pairMap([
  { plantA: "bean", plantB: "onion", relation: "bad" },
  { plantA: "bean", plantB: "carrot", relation: "neutral" },
  { plantA: "carrot", plantB: "onion", relation: "good" },
  { plantA: "bean", plantB: "lettuce", relation: "good" },
]);

test("fitOf: bad beats good beats neutral, no pair or no crops is unknown", () => {
  assert.equal(fitOf("bean", ["onion", "lettuce"], pairs), "bad");
  assert.equal(fitOf("bean", ["carrot", "lettuce"], pairs), "good");
  assert.equal(fitOf("bean", ["carrot"], pairs), "neutral");
  assert.equal(fitOf("bean", ["leek"], pairs), "unknown");
  assert.equal(fitOf("bean", [], pairs), "unknown");
  assert.equal(fitOf("onion", ["carrot"], pairs), "good"); // pair order does not matter
});

test("suggest: conflicts last, more good neighbours first, unknowns marked", () => {
  const out = suggest(["bean", "carrot", "leek"], [{ number: "B3", crops: ["onion"] }, { number: "B5", crops: [] }], pairs);
  assert.deepEqual(out.map((s) => [s.plantId, s.verdict]), [["carrot", "fit"], ["leek", "neutral"], ["bean", "conflict"]]);
  assert.deepEqual(out[0].fits, [{ number: "B3", fit: "good" }, { number: "B5", fit: "unknown" }]);
});

test("suggest: fewer unknowns wins a tie; a conflict with many goods stays last", () => {
  const ns = [{ number: "B1", crops: ["onion"] }, { number: "B2", crops: ["lettuce"] }];
  const out = suggest(["leek", "carrot", "bean"], ns, pairs);
  // carrot: good+unknown, leek: unknown+unknown, bean: bad+good
  assert.deepEqual(out.map((s) => s.plantId), ["carrot", "leek", "bean"]);
});
