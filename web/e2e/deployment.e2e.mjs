import assert from "node:assert/strict";
import { test } from "node:test";
import { APP } from "./lib.mjs";

test("the scheduled endpoint is closed to strangers (404 without CRON_SECRET, 401 with a wrong bearer)", async () => {
  const res = await fetch(`${APP}/api/cron/digest`, { headers: { authorization: "Bearer wrong" } });
  assert.ok([404, 401].includes(res.status), `got ${res.status}`);
});

test("the app starts on an empty database and serves requests (migrations ran)", async () => {
  assert.equal((await fetch(`${APP}/api/auth/csrf`)).status, 200);
});
