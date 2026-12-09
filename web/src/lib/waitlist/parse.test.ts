import { test } from "node:test";
import assert from "node:assert/strict";
import { offerOverdue, parseApplication, rateLimiter, retentionCutoff, retentionMonths } from "./parse.ts";

const form = (o: Record<string, string>) => Object.entries(o).reduce((f, [k, v]) => (f.set(k, v), f), new FormData());
const ok = { name: " Eva ", email: "Eva@Example.com", preference: "raised", note: "", consent: "on" };

test("accepts a valid application, trimming and lowercasing", () => {
  assert.deepEqual(parseApplication(form(ok)), { name: "Eva", email: "eva@example.com", preference: "raised", note: "" });
});

test("rejects missing consent, bad e-mail, bad preference, empty name", () => {
  assert.equal(parseApplication(form({ ...ok, consent: "" })), null);
  assert.equal(parseApplication(form({ ...ok, email: "nope" })), null);
  assert.equal(parseApplication(form({ ...ok, preference: "roof" })), null);
  assert.equal(parseApplication(form({ ...ok, name: "  " })), null);
});

test("a filled honeypot is a bot", () => {
  assert.equal(parseApplication(form({ ...ok, website: "http://spam" })), "bot");
});

test("rate limiter blocks after max and recovers after the window", () => {
  let t = 0;
  const hit = rateLimiter(2, 1000, () => t);
  assert.ok(hit("a") && hit("a"));
  assert.ok(!hit("a"));
  assert.ok(hit("b"));
  t = 1001;
  assert.ok(hit("a"));
});

test("an offer is overdue after exactly seven days", () => {
  const at = new Date("2026-12-01T10:00:00Z");
  assert.ok(!offerOverdue(at, new Date("2026-12-08T09:59:59Z")));
  assert.ok(offerOverdue(at, new Date("2026-12-08T10:00:00Z")));
});

test("retention defaults to 12 months and computes the cutoff", () => {
  assert.equal(retentionMonths(undefined), 12);
  assert.equal(retentionMonths("x"), 12);
  assert.equal(retentionMonths("0"), 12);
  assert.equal(retentionMonths("6"), 6);
  assert.equal(retentionCutoff(new Date("2026-12-09T00:00:00Z"), 12).toISOString(), "2025-12-09T00:00:00.000Z");
  assert.equal(retentionCutoff(new Date("2026-03-15T00:00:00Z"), 6).toISOString(), "2025-09-15T00:00:00.000Z");
});
