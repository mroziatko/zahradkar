import { test } from "node:test";
import assert from "node:assert/strict";
import { render, pickTemplate, DEFAULT_TEMPLATES } from "./templates.ts";
import { parsePrefs, inPestRadius, wantsCategory, wantsChannel, isPushEndpoint } from "./prefs.ts";

test("render fills placeholders and blanks unknown ones", () => {
  assert.equal(render("Bed {bed} x{n} {nope}!", { bed: "A1", n: 2 }), "Bed A1 x2 !");
});

test("admin override beats the built-in template, per language", () => {
  const o = [{ key: "pest", locale: "sk", subject: "S", body: "B" }];
  assert.equal(pickTemplate("pest", "sk", o).subject, "S");
  assert.equal(pickTemplate("pest", "en", o), DEFAULT_TEMPLATES.pest.en);
});

test("parsePrefs keeps known values and checks the radius", () => {
  assert.deepEqual(parsePrefs(["pest", "x"], ["push"], "7.5"), { categories: ["pest"], channels: ["push"], pestRadiusM: 7.5 });
  assert.equal(parsePrefs([], [], "-1"), null);
  assert.equal(parsePrefs([], [], ""), null);
  assert.equal(parsePrefs([], [], "5000"), null);
});

test("pest radius: 0 means the whole garden", () => {
  assert.ok(inPestRadius(500, 0));
  assert.ok(inPestRadius(5, 5));
  assert.ok(!inPestRadius(5.1, 5));
});

test("waitlist ignores category and channel choices, others respect them", () => {
  assert.ok(wantsCategory("waitlist", []));
  assert.ok(!wantsCategory("pest", ["digest"]));
  assert.ok(wantsCategory("pestgarden", ["pest"]));
  assert.ok(!wantsCategory("pestgarden", ["digest"]));
  assert.ok(wantsChannel("waitlist", "email", ["push"]));
  assert.ok(!wantsChannel("waitlist", "push", ["push"]));
  assert.ok(wantsChannel("pest", "push", ["push"]));
});

test("push endpoints: https on known push services only", () => {
  assert.ok(isPushEndpoint("https://fcm.googleapis.com/fcm/send/x"));
  assert.ok(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x"));
  assert.ok(isPushEndpoint("https://web.push.apple.com/x"));
  for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://10.0.0.1/x", "https://fcm.googleapis.com.evil.io/x", "https://fcm.googleapis.com:8443/x", "https://u@fcm.googleapis.com/x", "nope"]) assert.ok(!isPushEndpoint(bad), bad);
});
