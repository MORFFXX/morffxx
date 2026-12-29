import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import {
  readMaster,
  resolveProject,
  correspondence,
  random,
  frames,
  frameProgress,
  serialize,
  editMaster,
} from "@morffxx/sdk";
import { normalize, png } from "../packages/sdk/node.ts";
import { POST } from "../apps/studio/app/api/v1/[action]/route.ts";
import { executeWebCommand } from "../apps/studio/app/web-command.ts";
import sharp from "sharp";
mkdirSync("out", { recursive: true });
const dir = mkdtempSync("out/parity-");
const file = "examples/golden-bloom.morffxx";
const cli = (...args: string[]) =>
  execFileSync(process.execPath, ["apps/cli/main.ts", ...args]);
cli("validate", "--project", file);
const full = readMaster(JSON.parse(readFileSync(file, "utf8")));
assert.deepEqual(
  [
    full.width,
    full.height,
    full.duration,
    full.fps,
    full.graph.seed,
    full.graph.mapping,
    ...full.graph.nodes.map((n) => n.type),
  ],
  [1920, 1080, 5, 30, 161803, "Luminance", "Bloom", "Vortex"],
);
assert.equal(frames(resolveProject(full)), 150);
cli("inspect", "--project", file);
const edited = editMaster(full, { ids: ["a"], patch: { strength: 0.5 } });
assert.equal(edited.graph.nodes[0].strength, 0.5);
assert.deepEqual(readMaster(JSON.parse(serialize(edited))), edited);
const width = 320,
  height = 180;
const small = { ...full, width, height };
const p = resolveProject(small);
const pair = await Promise.all(
  p.images.map((image) => normalize(image, width, height)),
);
const buf = execFileSync(
  "cargo",
  [
    "run",
    "--offline",
    "--locked",
    "--quiet",
    "--release",
    "--example",
    "parity",
    "--",
    String(width),
  ],
  { input: Buffer.concat(pair), maxBuffer: 2 ** 21 },
);
assert.equal(buf.readUInt32LE(), frames(p));
assert.equal(buf.readUInt32LE(4), random(p.graph.seed) * 2 ** 32);
let pos = 8;
for (let i = 0; i < frames(p); i++, pos += 8)
  assert.equal(buf.readDoubleLE(pos), frameProgress(i, frames(p)));
for (const mapping of [
  "Luminance",
  "Permutation",
  "Direct",
  "Mirror",
  "Radial",
] as const) {
  const m = correspondence(
    { ...p.graph, mapping },
    width,
    height,
    pair[0],
    pair[1],
  );
  for (const j of m) {
    assert.equal(buf.readUInt32LE(pos), j);
    pos += 4;
  }
}
assert.equal(pos, buf.length);
const request: import("../apps/studio/app/web-command.ts").RequestAction =
  async (action, input) => {
    const body = JSON.stringify(input);
    const res = await POST(
      new Request("http://localhost/api/v1/" + action, {
        method: "POST",
        headers: {
          host: "localhost",
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
        body,
      }),
      { params: Promise.resolve({ action }) },
    );
    assert.equal(res.status, 200);
    return res;
  };
await request("validate", { project: full }, new AbortController().signal);
const project = dir + "/small.morffxx";
writeFileSync(project, serialize(small));
for (const t of [0, 0.5, 1]) {
  const path = dir + "/" + t + ".png";
  cli("preview", "--project", project, "--t", String(t), "--output", path);
  const ref = await png(p, t);
  assert.deepEqual(readFileSync(path), ref);
  if (t !== 0.5) assert.deepEqual(await sharp(ref).raw().toBuffer(), pair[t]);
  const result = await executeWebCommand("preview", small, {
    name: "test",
    signal: new AbortController().signal,
    t,
    request,
  });
  assert.deepEqual(Buffer.from(await result.blob.arrayBuffer()), ref);
}
const movie = await executeWebCommand("render", small, {
  name: "golden",
  signal: new AbortController().signal,
  request,
});
writeFileSync(dir + "/golden.mp4", Buffer.from(await movie.blob.arrayBuffer()));
const report = {
  video: "golden.mp4",
  file,
  width,
  height,
  frames: frames(p),
  rust: [
    "seed",
    "timeline",
    "Luminance",
    "Permutation",
    "Direct",
    "Mirror",
    "Radial",
  ],
  png: ["SDK", "CLI", "Web command via POST handler"],
  samples: [0, 0.5, 1],
  unverified: ["Desktop GUI", "browser", "GPU", "MCP", "WASM"],
};
writeFileSync(dir + "/report.json", JSON.stringify(report, null, 2));
console.log(dir, report);
