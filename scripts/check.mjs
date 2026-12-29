import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { recovery } from "./recovery.mjs";
const store = recovery();
const id = store.save();
const { path } = store.locate(id);
const report = {
  id,
  started: new Date().toISOString(),
  checks: [],
  passed: false,
};
function record() {
  writeFileSync(
    join(path, "checks.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
record();
console.log("Testing checkpoint", id);
const npm = process.env.npm_execpath;
if (!npm) throw Error("Use npm run check");
for (const name of [
  "version:check",
  "format:check",
  "doctor",
  "typecheck",
  "lint",
  "test",
  "test:core",
  "test:parity",
  "test:integration",
  "test:visual",
  "smoke",
  "build",
]) {
  const result = spawnSync(process.execPath, [npm, "run", name], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    encoding: "utf8",
    timeout: 300000,
    maxBuffer: 8 * 1024 * 1024,
  });
  const log =
    (result.stdout ?? "") +
    (result.stderr ?? "") +
    (result.error?.message ?? "");
  writeFileSync(join(path, name.replace(":", "-") + ".log"), log);
  console.log(name, result.status === 0 ? "passed" : "failed");
  report.checks.push({ name, exit: result.status, signal: result.signal });
  record();
  if (result.status !== 0) {
    console.error(log.slice(-3000));
    process.exit(1);
  }
}
const { commands } = await import("@morffxx/sdk/commands");
const html = readFileSync("apps/studio/.next/server/app/cli.html", "utf8");
const select =
  html.match(/<select[^>]*aria-label="Command"[^>]*>(.*?)<\/select>/s)?.[1] ??
  "";
for (const key of Object.keys(commands))
  if (!select.includes('value="' + key + '"'))
    throw Error("Missing browser command " + key);
for (const file of ["out/review.png", "out/demo.mp4"])
  if (readFileSync(file).length < 100) throw Error("Missing output " + file);
report.finished = new Date().toISOString();
report.passed = true;
record();
store.promote(id);
console.log("Passing checkpoint", id, "(local automated checks only)");
