// docs/features/files.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { gardener, jar } from "./lib.mjs";

const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
const upload = (j, bytes, name = "a.png", type = "image/png") => {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type }), name);
  return j.fetch("/api/files", { method: "POST", body: form });
};

test("a gardener uploads a photo and reads it back", async () => {
  const g = await gardener();
  const res = await upload(g, PNG);
  assert.equal(res.status, 201);
  const { url } = await res.json();
  const got = await g.fetch(url);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("content-type"), "image/png");
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), PNG);

  assert.equal((await jar().fetch(url)).status, 401, "signed-out users can't read files");
});

test("a non-image is refused even when it claims to be one", async () => {
  const g = await gardener();
  const res = await upload(g, new TextEncoder().encode("<svg onload=alert(1)>"), "x.png", "image/png");
  assert.equal(res.status, 415);
});

test("a file over 10 MB is refused", async () => {
  const g = await gardener();
  const big = new Uint8Array(10 * 1024 * 1024 + 1);
  big.set(PNG);
  assert.equal((await upload(g, big)).status, 413);
});

test("signed-out users can't upload", async () => {
  assert.equal((await upload(jar(), PNG)).status, 401);
});
