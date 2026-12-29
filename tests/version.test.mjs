import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

test("release verification accepts only the synchronized stable tag", () => {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  const run = (tag) =>
    spawnSync(process.execPath, ["scripts/version.mjs", tag], {
      encoding: "utf8",
    });
  const valid = run("v" + version);
  assert.equal(valid.status, 0, valid.stderr);
  for (const tag of [
    version,
    "v" + version + "-preview",
    "v0" + version,
    "v" + version + ".1",
    "v" + version + "0",
  ]) {
    const result = run(tag);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /AssertionError/);
  }
});
