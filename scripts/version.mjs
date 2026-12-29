import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const root = json("package.json"),
  lock = json("package-lock.json");
const core = JSON.parse(
  execFileSync(
    "cargo",
    ["metadata", "--format-version", "1", "--locked", "--offline", "--no-deps"],
    { encoding: "utf8" },
  ),
).packages.find((p) => p.name === "morffxx-core");
assert.match(root.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
for (const version of [
  core.version,
  json("packages/sdk/package.json").version,
  root.dependencies["@morffxx/sdk"],
  lock.version,
  lock.packages[""].version,
  lock.packages["packages/sdk"].version,
])
  assert.equal(version, root.version);
if (process.argv.length > 2) assert.equal(process.argv[2], "v" + root.version);
console.log("Release versions agree", root.version);
