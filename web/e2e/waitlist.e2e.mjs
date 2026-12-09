// docs/features/waitlist.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { APP, MAIL, jar, sql } from "./lib.mjs";

const rnd = () => Math.random().toString(36).slice(2, 10);
const ip = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const base = { name: "Eva Nováková", email: "", preference: "raised", note: "Rada by som paradajky", consent: "on", website: "" };

const submit = (fields, from = ip()) => fetch(`${APP}/api/waitlist`, { method: "POST", redirect: "manual", headers: { "x-forwarded-for": from }, body: new URLSearchParams(fields) });
const rows = async (email) => { const db = sql(); const r = await db`select * from waitlist where email = ${email}`; await db.end(); return r; };
const mailsTo = async (email) => (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)).json()).messages ?? [];

async function verificationLink(email) {
  for (let i = 0; i < 20; i++) {
    const [m] = await mailsTo(email);
    if (m) return (await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json()).Text.match(/https?:\/\/\S+\/waitlist\/verify\?token=\S+/)[0];
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.fail(`no mail for ${email}`);
}

test("the sign-in page links to the waitlist, and the form is public", async () => {
  assert.match(await (await jar().fetch("/login")).text(), /href="\/waitlist"/);
  const page = await jar().fetch("/waitlist");
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /name="consent"/);
  assert.match(html, /name="website"/);
});

test("an applicant joins, verifies by link and is on the list", async () => {
  const email = `w-${rnd()}@example.com`;
  const res = await submit({ ...base, email: email.toUpperCase() });
  assert.equal(res.headers.get("location"), "/waitlist?sent=1");
  const [row] = await rows(email);
  assert.equal(row.preference, "raised");
  assert.equal(row.verified_at, null);
  assert.ok(row.consent_at);
  const link = await verificationLink(email);
  const ok = await jar().fetch(link.replace(/^https?:\/\/[^/]+/, ""));
  assert.equal(ok.headers.get("location"), "/waitlist?verified=1");
  assert.ok((await rows(email))[0].verified_at);
  assert.equal((await jar().fetch(link.replace(/^https?:\/\/[^/]+/, ""))).headers.get("location"), "/waitlist?verified=1");
});

test("missing consent, bad e-mail and bad preference are refused and nothing is stored", async () => {
  const email = `w-${rnd()}@example.com`;
  for (const bad of [{ consent: "" }, { email: "nope" }, { preference: "roof" }, { name: " " }]) {
    const res = await submit({ ...base, email, ...bad });
    assert.equal(res.headers.get("location"), "/waitlist?error=invalid");
  }
  assert.equal((await rows(email)).length, 0);
  assert.equal((await rows("nope")).length, 0);
});

test("a filled honeypot looks successful but stores nothing", async () => {
  const email = `w-${rnd()}@example.com`;
  assert.equal((await submit({ ...base, email, website: "http://spam" })).headers.get("location"), "/waitlist?sent=1");
  assert.equal((await rows(email)).length, 0);
  assert.equal((await mailsTo(email)).length, 0);
});

test("the sixth submission from one address is rate limited", async () => {
  const from = ip();
  for (let i = 0; i < 5; i++) assert.equal((await submit({ ...base, email: `w-${rnd()}@example.com`, website: "x" }, from)).headers.get("location"), "/waitlist?sent=1");
  assert.equal((await submit({ ...base, email: `w-${rnd()}@example.com` }, from)).headers.get("location"), "/waitlist?error=rate");
});

test("an unknown token is rejected", async () => {
  assert.equal((await jar().fetch("/waitlist/verify?token=nope")).headers.get("location"), "/waitlist?error=token");
});

test("a verified address is not overwritten and gets no new mail", async () => {
  const email = `w-${rnd()}@example.com`;
  await submit({ ...base, email });
  await jar().fetch((await verificationLink(email)).replace(/^https?:\/\/[^/]+/, ""));
  const [{ ID: id }] = await mailsTo(email);
  await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE", body: JSON.stringify({ IDs: [id] }) });
  await submit({ ...base, email, name: "Someone else" });
  const [row] = await rows(email);
  assert.equal(row.name, base.name);
  assert.ok(row.verified_at);
  assert.equal((await mailsTo(email)).length, 0);
});
