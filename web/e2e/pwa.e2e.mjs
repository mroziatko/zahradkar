// docs/features/pwa.feature
import { test } from "node:test";
import assert from "node:assert/strict";
import { APP } from "./lib.mjs";

test("pwa: manifest, icons, service worker, offline page", async () => {
  const html = await (await fetch(`${APP}/login`)).text();
  assert.match(html, /rel="manifest"/);
  assert.match(html, /apple-touch-icon|rel="apple"|180\.png/);
  const m = await (await fetch(`${APP}/manifest.webmanifest`)).json();
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "/");
  assert.ok(m.name);
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
  for (const i of m.icons) {
    const r = await fetch(APP + i.src);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "image/png");
  }
  const sw = await fetch(`${APP}/sw.js`);
  assert.equal(sw.status, 200);
  assert.match(sw.headers.get("content-type"), /javascript/);
  assert.match(await sw.text(), /offline\.html/);
  const off = await fetch(`${APP}/offline.html`);
  assert.equal(off.status, 200);
  assert.match(await off.text(), /offline/i);
});
