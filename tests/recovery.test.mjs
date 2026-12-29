import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  existsSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { recovery } from "../scripts/recovery.mjs";
test("checkpoints exclude local secrets and restore into a new directory", (t) => {
  const root = mkdtempSync(join(tmpdir(), "morffxx-restore-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = recovery(root);
  writeFileSync(join(root, "package.json"), "{}");
  mkdirSync(join(root, "apps"));
  for (const file of [
    ".env",
    ".env.local",
    "apps/.env.local",
    "apps/private.key",
  ])
    writeFileSync(join(root, file), "secret");
  writeFileSync(join(root, "apps/main.ts"), "original");
  const baseline = store.save();
  store.promote(baseline);
  assert.equal(store.save(true), null);
  writeFileSync(join(root, "apps/main.ts"), "changed");
  const current = store.save(true);
  assert.notEqual(current, baseline);
  const copy = store.restore("passing");
  assert.equal(readFileSync(join(copy, "apps/main.ts"), "utf8"), "original");
  assert.equal(readFileSync(join(root, "apps/main.ts"), "utf8"), "changed");
  assert.equal(
    readFileSync(join(store.restore(), "apps/main.ts"), "utf8"),
    "changed",
  );
  assert.equal(existsSync(join(copy, "apps/.env.local")), false);
  assert.equal(existsSync(join(copy, "apps/private.key")), false);
  assert.throws(() => store.promote(baseline), /changed/);
  assert.throws(() => store.restore("../unsafe"), /Invalid/);
  writeFileSync(join(root, ".recovery", current, "source/package.json"), "bad");
  assert.throws(() => store.restore(current), /damaged/);
  assert.equal(store.locate("passing").id, baseline);
});

test("Next route generation does not invalidate a clean build snapshot", (t) => {
  const root = mkdtempSync(join(tmpdir(), "morffxx-next-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "package.json"), "{}");
  mkdirSync(join(root, "apps/studio"), { recursive: true });
  const store = recovery(root);
  const id = store.save();
  writeFileSync(join(root, "apps/studio/next-env.d.ts"), "// generated");
  store.promote(id);
  assert.equal(store.save(true), null);
});
