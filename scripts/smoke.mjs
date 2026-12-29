import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { tool, png } from "@morffxx/sdk/node";
import { readMaster } from "@morffxx/sdk";
mkdirSync("out", { recursive: true });
const dir = mkdtempSync("out/smoke-");
const run = (...args) =>
  execFileSync(process.execPath, ["apps/cli/main.ts", ...args], {
    timeout: 120000,
  });
const project = join(dir, "demo.morffxx"),
  still = join(dir, "midpoint.png"),
  video = join(dir, "demo.mp4");
console.log(run("doctor").toString().trim());
run(
  "init",
  "--project",
  "examples/basic/gravity-well.morffxx",
  "--from",
  "apps/studio/public/0.png",
  "--to",
  "apps/studio/public/1.png",
  "--output",
  project,
);
run("validate", "--project", project);
run("preview", "--project", project, "--t", "0.5", "--output", still);
const master = readMaster(JSON.parse(readFileSync(project, "utf8")));
assert.deepEqual(readFileSync(still), await png(master, 0.5));
run("render", "--project", project, "--output", video);
const meta = JSON.parse(
  execFileSync(
    tool("ffprobe"),
    [
      "-v",
      "error",
      "-of",
      "json",
      "-show_entries",
      "stream=width,height,avg_frame_rate,codec_name,nb_frames,duration,pix_fmt",
      video,
    ],
    { timeout: 20000 },
  ),
).streams[0];
assert.equal(meta.codec_name, "h264");
assert.equal(meta.pix_fmt, "yuv420p");
assert.deepEqual(
  [
    meta.width,
    meta.height,
    Number(meta.nb_frames),
    Number(meta.duration),
    meta.avg_frame_rate,
  ],
  [480, 270, 48, 2, "24/1"],
);
execFileSync(
  tool("ffmpeg"),
  ["-v", "error", "-xerror", "-i", video, "-f", "null", "-"],
  { timeout: 30000 },
);
writeFileSync(join(dir, "verification.json"), JSON.stringify(meta, null, 2));
console.log("CLI and SDK frames match. H.264 decode passed.", dir);
