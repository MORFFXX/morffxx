import { recovery } from "./recovery.mjs";
import {
  statfsSync,
  writeFileSync,
  renameSync,
  readFileSync,
  unlinkSync,
} from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
const until = Date.parse(process.argv[2] ?? "");
if (
  !Number.isFinite(until) ||
  until <= Date.now() ||
  until - Date.now() > 24 * 3600 * 1000
)
  throw Error("Supply an ISO deadline within the next 24 hours");
const store = recovery();
const lock = ".recovery/watcher.pid";
writeFileSync(lock, String(process.pid), { flag: "wx" });
function cleanup() {
  if (readFileSync(lock, "utf8") === String(process.pid)) unlinkSync(lock);
}
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));
while (Date.now() < until) {
  const { bavail, bsize } = statfsSync(".");
  if (bavail * bsize < 2 * 1024 ** 3)
    throw Error("Less than 2 GiB free, stopping watcher");
  const now = new Date().toISOString();
  try {
    const id = store.save(true);
    if (id) console.log(now, "saved", id);
    writeFileSync(
      ".recovery/.heartbeat",
      JSON.stringify({
        pid: process.pid,
        lastScan: now,
        until: new Date(until).toISOString(),
      }),
    );
    renameSync(".recovery/.heartbeat", ".recovery/heartbeat.json");
  } catch (err) {
    console.error(now, err.message);
  }
  await pause(Math.min(30000, Math.max(0, until - Date.now())));
}
console.log(new Date().toISOString(), "watch complete");
