// Opt-in foreground runner for a dedicated local clone.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
const hours = Number(process.argv[2]);
if (!Number.isInteger(hours) || hours < 1 || hours > 8)
  throw Error("Specify 1–8 hourly passes");
const git = (...args) => {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.status !== 0) throw Error("Run in a dedicated Git clone");
  return result.stdout.trim();
};
if (
  git("rev-parse", "--show-toplevel") !== process.cwd() ||
  git("status", "--porcelain")
)
  throw Error("Start at a clean clone root");
const folder = "out/hourly";
mkdirSync(folder, { recursive: true });
const lock = folder + "/active";
mkdirSync(lock);
const start = Date.now();
try {
  for (let i = 0; i < hours; i++) {
    const due = start + i * 3600000;
    await sleep(Math.max(0, due - Date.now()));
    if (existsSync(folder + "/STOP") || Date.now() > due + 60000) break;
    const path = folder + "/" + new Date().toISOString().replaceAll(":", "-");
    const result = spawnSync(
      "codex",
      [
        "exec",
        "--ephemeral",
        "--sandbox",
        "workspace-write",
        "--output-last-message",
        path + ".md",
        "Follow AGENTS.md. Inspect prior work and take one bounded TASKS.md implementation step with tests and checkpoint. Preserve changes. No installs, external services, purchases, git writes, pushes, deployment or scheduling. Report only actual changes, checks, blockers and next action. Stop on conflicts.",
      ],
      { timeout: 45 * 60000, stdio: "inherit" },
    );
    writeFileSync(
      path + ".txt",
      JSON.stringify(
        {
          exit: result.status,
          signal: result.signal,
          error: result.error?.message,
          status: git("status", "--short"),
        },
        null,
        2,
      ),
    );
    if (result.status !== 0) {
      process.exitCode = 1;
      break;
    }
  }
} finally {
  rmSync(lock, { recursive: true });
}
