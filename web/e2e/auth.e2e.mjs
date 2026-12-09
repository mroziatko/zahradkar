// docs/features/sign-in.feature, people.feature, language.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { admin, gardener, jar, requestLink } from "./lib.mjs";

test("a stranger is refused", async () => {
  assert.match(await requestLink(jar(), "stranger@example.com"), /error=AccessDenied/);
});

test("ADMIN_EMAIL signs in as admin and can open People", async () => {
  const a = await admin();
  const home = await (await a.fetch("/")).text();
  assert.match(home, /admin@hriadka\.local/);
  assert.match(home, /správca/);
  assert.equal((await a.fetch("/admin/people")).status, 200);
});

test("an invited gardener signs in and is kept out of admin pages", async () => {
  const g = await gardener();
  assert.match(await (await g.fetch("/")).text(), /záhradkár/);
  assert.ok([302, 303, 307].includes((await g.fetch("/admin/people")).status));
});

test("language from cookie", async () => {
  assert.match(await (await jar().fetch("/login", { headers: { cookie: "locale=en" } })).text(), /Send sign-in link/);
});
