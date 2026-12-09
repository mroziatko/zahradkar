import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

test("docs/deployment.md lists every environment variable the app reads", () => {
  const guide = readFileSync("../docs/deployment.md", "utf8");
  const vars = new Set(["AUTH_SECRET", "AUTH_TRUST_HOST", "S3_CREATE_BUCKET"]);
  for (const f of walk("src").filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) vars.add(m[1]);
    for (const m of src.matchAll(/const \{([^}]+)\} = process\.env/g)) for (const v of m[1].split(",")) vars.add(v.trim());
  }
  vars.delete("NEXT_RUNTIME");
  for (const v of vars) assert.ok(guide.includes("`" + v + "`"), `${v} missing from docs/deployment.md`);
});

test("vercel.json cron points at an existing route and the guide covers backups", () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.equal(crons[0].path, "/api/cron/digest");
  assert.ok(readdirSync("src/app/api/cron/digest").includes("route.ts"));
  assert.match(crons[0].schedule, /^(\S+ ){4}\S+$/);
  assert.match(readFileSync("../docs/deployment.md", "utf8"), /## Backups[\s\S]*pg_dump/);
});
