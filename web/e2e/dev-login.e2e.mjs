// docs/features/sign-in.feature: local test sign-in (needs DEV_LOGIN=true, the docker-compose.yml default)
import { test } from "node:test";
import assert from "node:assert/strict";
import { jar } from "./lib.mjs";

/** Submits the dev sign-in form like a browser without JS: the form carries the server action id. */
async function devSignIn(email, marker = 'id="dev-email"') {
  const j = jar();
  const html = await (await j.fetch("/login")).text();
  const form = html.match(new RegExp(`<form[^>]*>(?:(?!</form>).)*${marker}(?:(?!</form>).)*</form>`, "s"))?.[0];
  assert.ok(form, "dev sign-in form shown");
  const body = new FormData();
  for (const [, name, value] of form.matchAll(/<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*?(?:value="([^"]*)")?[^>]*>/g)) body.append(name, value ?? "");
  body.append("email", email);
  return { j, res: await j.fetch("/login", { method: "POST", body }) };
}

test("dev sign-in signs ADMIN_EMAIL in without e-mail", async () => {
  const { j, res } = await devSignIn("admin@hriadka.local");
  assert.equal(res.headers.get("location"), "/");
  const home = await (await j.fetch("/")).text();
  assert.match(home, /admin@hriadka\.local/);
  assert.match(home, /správca/);
});

test("dev sign-in keeps the invite rule", async () => {
  const { j, res } = await devSignIn("stranger@example.com");
  assert.match(res.headers.get("location"), /\/login\?error=AccessDenied/);
  assert.match((await j.fetch("/")).headers.get("location") ?? "", /\/login/);
});

test("a test gardener account is created and signed in from its button", async () => {
  const { j, res } = await devSignIn("gardener1@hriadka.local", 'value="gardener1@hriadka.local"');
  assert.equal(res.headers.get("location"), "/");
  const home = await (await j.fetch("/")).text();
  assert.match(home, /gardener1@hriadka\.local/);
  assert.match(home, /záhradkár/);
});
