import { test } from "node:test";
import assert from "node:assert/strict";
import { periodKey } from "./period.ts";

const d = (s: string) => new Date(s + "T12:00:00Z");

test("period keys per recurrence", () => {
  assert.equal(periodKey("daily", d("2026-12-09")), "2026-12-09");
  assert.equal(periodKey("monthly", d("2026-12-09")), "2026-12");
  assert.equal(periodKey("weekly", d("2026-12-09")), "2026-W50");
});

test("ISO week crosses the year boundary", () => {
  assert.equal(periodKey("weekly", d("2027-01-01")), "2026-W53");
  assert.equal(periodKey("weekly", d("2024-12-30")), "2025-W01");
});

test("seasons, with winter spanning the new year", () => {
  assert.equal(periodKey("seasonal", d("2026-04-01")), "2026-spring");
  assert.equal(periodKey("seasonal", d("2026-12-31")), "2026-winter");
  assert.equal(periodKey("seasonal", d("2027-02-28")), "2026-winter");
  assert.equal(periodKey("seasonal", d("2027-03-01")), "2027-spring");
});
