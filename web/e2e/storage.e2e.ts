// Integration test against a running S3 server: `docker compose up s3`, then `npm run test:s3` in web/.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.S3_ENDPOINT ??= "http://localhost:8333";
process.env.S3_BUCKET ??= "hriadka-test";
process.env.S3_ACCESS_KEY ??= "hriadka";
process.env.S3_SECRET_KEY ??= "hriadka-local-secret";
const { ensureBucket, putObject, getObject, deleteObject } = await import("../src/lib/storage.ts");

test("bucket, put, get, delete round trip", async () => {
  await ensureBucket();
  await ensureBucket(); // idempotent
  const bytes = new TextEncoder().encode("hello garden");
  await putObject("t/hello.txt", bytes.buffer as ArrayBuffer, "text/plain");
  const res = await getObject("t/hello.txt");
  assert.equal(await res.text(), "hello garden");
  await deleteObject("t/hello.txt");
  await assert.rejects(getObject("t/hello.txt"), /404/);
});

test("wrong credentials are refused", async () => {
  const secret = process.env.S3_SECRET_KEY;
  process.env.S3_SECRET_KEY = "wrong";
  try {
    await assert.rejects(putObject("t/x.txt", new ArrayBuffer(1), "text/plain"), /403|401/);
  } finally {
    process.env.S3_SECRET_KEY = secret;
  }
});
