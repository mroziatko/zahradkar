import { test } from "node:test";
import assert from "node:assert/strict";
import { daysWithoutEntry, parseUnmaintained } from "./unmaintained-days.ts";

const d = (s: string) => new Date(s + "T10:00:00Z");

test("counts calendar days", () => assert.equal(daysWithoutEntry(d("2026-06-01"), d("2026-06-15"), []), 14));
test("same day is zero", () => assert.equal(daysWithoutEntry(d("2026-06-01"), d("2026-06-01"), []), 0));
test("winter months are skipped", () => {
  assert.equal(daysWithoutEntry(d("2026-11-20"), d("2027-03-05"), [12, 1, 2]), 11 + 4); // 20-30 Nov, 1-4 Mar
  assert.equal(daysWithoutEntry(d("2026-12-05"), d("2027-02-20"), [12, 1, 2]), 0);
});
test("parse validates", () => {
  assert.deepEqual(parseUnmaintained(14, [2, 1, 1]), { days: 14, months: [1, 2] });
  for (const [a, b] of [[0, []], [1.5, []], [14, [13]], [14, "x"], ["14", []]]) assert.equal(parseUnmaintained(a, b), null);
});
