import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  executeWebCommand,
  type RequestAction,
} from "../apps/studio/app/web-command.ts";
import { commands, type Command } from "@morffxx/sdk/commands";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tool, png, video } from "../packages/sdk/node.ts";
import { POST } from "../apps/studio/app/api/v1/[action]/route.ts";
import { readMaster, resolveProject } from "@morffxx/sdk";
import assert from "node:assert/strict";
await mkdir("out", { recursive: true });
const tmp = await mkdtemp("out/job-");
const run = (...args: string[]) =>
  execFileSync(process.execPath, ["apps/cli/main.ts", ...args]);
try {
  const project = tmp + "/example.morffxx";
  run(
    "init",
    "--from",
    "apps/studio/public/0.png",
    "--to",
    "apps/studio/public/1.png",
    "--resolution",
    "480x270",
    "--duration",
    "2",
    "--preset",
    "gravity-well",
    "--output",
    project,
  );
  run("validate", "--project", project);
  const file = readMaster(JSON.parse(await readFile(project, "utf8")));
  const p = resolveProject(file);
  run("preview", "--project", project, "--output", tmp + "/half.png");
  assert.deepEqual(await readFile(tmp + "/half.png"), await png(p, 0.5));
  const portable = tmp + "/preset.morffxx";
  run("preset", "--project", project, "--output", portable);
  const data = JSON.parse(await readFile(portable, "utf8"));
  assert.equal(data.images, undefined);
  assert.equal(data.format, "morffxx");
  run(
    "preview",
    "--project",
    portable,
    "--from",
    "apps/studio/public/0.png",
    "--to",
    "apps/studio/public/1.png",
    "--output",
    tmp + "/rebound.png",
  );
  assert.deepEqual(
    await readFile(tmp + "/half.png"),
    await readFile(tmp + "/rebound.png"),
  );
  await writeFile("out/preset.morffxx", await readFile(portable));
  const request: RequestAction = async (action, data, signal) => {
    const body = JSON.stringify(data);
    const response = await POST(
      new Request("http://localhost/api/v1/" + action, {
        method: "POST",
        headers: {
          host: "localhost",
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
        body,
        signal,
      }),
      { params: Promise.resolve({ action }) },
    );
    assert.equal(response.status, 200, action);
    return response;
  };
  const checked = new Set<string>();
  async function web(cmd: Command, input: unknown = file, operation?: unknown) {
    const result = await executeWebCommand(cmd, input, {
      name: "test",
      request,
      operation,
      signal: new AbortController().signal,
    });
    checked.add(cmd);
    return result;
  }
  for (const command of ["contract", "nodes", "presets"] as const) {
    assert.deepEqual(
      JSON.parse((await web(command)).text!),
      JSON.parse(run(command).toString()),
    );
  }
  const tools = JSON.parse((await web("doctor")).text!).tools;
  assert.deepEqual(
    tools.map((item: { version: string }) => item.version),
    run("doctor").toString().trim().split(/\r?\n/),
  );
  for (const command of ["inspect", "validate"] as const) {
    assert.equal(
      (await web(command)).text,
      run(command, "--project", project).toString().trim(),
    );
  }
  assert.equal(
    await (await web("init")).blob.text(),
    await readFile(project, "utf8"),
  );
  assert.equal(
    await (await web("preset")).blob.text(),
    await readFile(portable, "utf8"),
  );
  const op = { ids: ["a"], newGroup: "spiral" };
  run(
    "edit",
    "--project",
    portable,
    "--operation",
    JSON.stringify(op),
    "--output",
    tmp + "/edit.morffxx",
  );
  assert.equal(
    await (await web("edit", data, op)).blob.text(),
    await readFile(tmp + "/edit.morffxx", "utf8"),
  );
  for (const frame of [
    await web("preview"),
    await web("export", { ...file, outputFormat: "PNG" }),
  ]) {
    assert.deepEqual(
      Buffer.from(await frame.blob.arrayBuffer()),
      await readFile(tmp + "/half.png"),
    );
  }
  const clip = tmp + "/clip.mp4";
  // Abort after the encoder gets its own temporary directory, then retry normally.
  const scratch = resolve(tmp, "cancel");
  await mkdir(scratch);
  const variable = process.platform === "win32" ? "TEMP" : "TMPDIR";
  const prior = process.env[variable];
  process.env[variable] = scratch;
  const cancel = new AbortController();
  const poll = setInterval(() => {
    if (readdirSync(scratch).length) cancel.abort();
  }, 20);
  try {
    await assert.rejects(video({ ...p, duration: 5 }, cancel.signal), {
      name: "AbortError",
    });
    assert.deepEqual(readdirSync(scratch), []);
    console.log("Encoder cancellation and cleanup passed");
  } finally {
    clearInterval(poll);
    if (prior === undefined) delete process.env[variable];
    else process.env[variable] = prior;
  }
  const movie = await web("render");
  assert.equal(movie.blob.type, "video/mp4");
  await writeFile(clip, new Uint8Array(await movie.blob.arrayBuffer()));
  assert.deepEqual([...checked].sort(), Object.keys(commands).sort());
  console.log("Verified " + checked.size + " web commands");
  execFileSync(tool("ffmpeg"), [
    "-v",
    "error",
    "-xerror",
    "-i",
    clip,
    "-f",
    "null",
    "-",
  ]);
  console.log(
    execFileSync(tool("ffprobe"), [
      "-v",
      "error",
      "-show_entries",
      "stream=width,height,duration,nb_frames,codec_name,pix_fmt,avg_frame_rate",
      clip,
    ]).toString(),
  );
  await writeFile("out/demo.mp4", await readFile(clip));
  await writeFile("out/example.morffxx", await readFile(project));
} finally {
  await rm(tmp, { recursive: true, force: true });
}
