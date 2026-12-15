import { test } from "node:test";
import assert from "node:assert/strict";
import { devLoginEnabled } from "./dev-login.ts";

test("dev login only with DEV_LOGIN=true on an http localhost AUTH_URL", () => {
  assert.equal(devLoginEnabled({ DEV_LOGIN: "true", AUTH_URL: "http://localhost:3000" }), true);
  assert.equal(devLoginEnabled({ DEV_LOGIN: "true", AUTH_URL: "http://127.0.0.1:3000" }), true);
  assert.equal(devLoginEnabled({ AUTH_URL: "http://localhost:3000" }), false);
  assert.equal(devLoginEnabled({ DEV_LOGIN: "true", AUTH_URL: "https://hriadka.example.org" }), false);
  assert.equal(devLoginEnabled({ DEV_LOGIN: "true", AUTH_URL: "http://localhost.example.org" }), false);
  assert.equal(devLoginEnabled({ DEV_LOGIN: "true" }), false);
});
