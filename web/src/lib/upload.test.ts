import { test } from "node:test";
import assert from "node:assert/strict";
import { detectImageType } from "./upload.ts";

const bytes = (...v: number[]) => new Uint8Array([...v, ...new Array(16).fill(0)]);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

test("recognises JPEG, PNG and WebP by their first bytes", () => {
  assert.equal(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(detectImageType(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"))), "image/webp");
});

test("rejects everything else, whatever it claims to be", () => {
  assert.equal(detectImageType(bytes(...ascii("<svg"))), null);
  assert.equal(detectImageType(bytes(...ascii("%PDF"))), null);
  assert.equal(detectImageType(new Uint8Array()), null);
});
