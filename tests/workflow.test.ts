import { test } from "node:test";
import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";
import { once } from "node:events";
import {
  readMaster,
  serialize,
  group,
  edit,
  resolveProject,
  presets,
  contract,
  renderer,
  graph,
  stage,
  definitions,
  type Project,
  type Graph,
} from "@morffxx/sdk";
import { asImage, png } from "@morffxx/sdk/node";
import sharp from "sharp";
import { GET, POST } from "../apps/studio/app/api/v1/[action]/route.ts";
import { preview, scheduler } from "../apps/studio/app/preview.ts";
const g = presets["Gravity well"];
const w = 13,
  h = 11,
  a = Uint8Array.from({ length: 4 * w * h }, (_, i) => (i * 59) % 256),
  b = a.slice().reverse();
async function image(bytes: Uint8Array) {
  return asImage(
    await sharp(bytes, { raw: { width: w, height: h, channels: 4 } })
      .png()
      .toBuffer(),
  );
}
async function post(action: string, input: unknown) {
  const body = JSON.stringify(input);
  return POST(
    new Request("http://localhost/api/v1/" + action, {
      method: "POST",
      body,
      headers: {
        host: "localhost",
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(body)),
      },
    }),
    { params: Promise.resolve({ action }) },
  );
}
test("master retains nested graph, output settings and assets across API, SDK and desktop protocol", async () => {
  const p: Project = {
    graph: edit(
      group(
        group({ ...g, seed: 4294967295 }, ["a"], "inner"),
        ["inner"],
        "outer",
      ),
      ["outer"],
      { rate: -1.3 },
    ),
    width: w,
    height: h,
    fps: 60,
    duration: 2.7,
    images: [await image(a), await image(b)],
    outputFormat: "PNG",
  };
  const saved = JSON.parse(serialize(p)),
    preset = JSON.parse(serialize(p, false));
  assert.equal(preset.format, "morffxx");
  assert.ok(!("images" in preset));
  assert.deepEqual(resolveProject(readMaster(preset), p.images), p);
  assert.deepEqual(resolveProject(readMaster(saved)), p);
  for (const file of [saved, preset])
    assert.deepEqual(await (await post("master", file)).json(), file);
  const response = await post("frame", {
    project: preset,
    images: p.images,
    t: 0.425,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(
    Buffer.from(await response.arrayBuffer()),
    await png(saved, 0.425),
  );
  assert.equal((await post("frame", { project: preset })).status, 400);
  assert.equal((await post("master", { ...saved, version: 2 })).status, 400);
  assert.equal(
    (await post("master", { ...saved, graph: { ...g, unknown: true } })).status,
    400,
  );
  assert.equal(
    (await post("master", { ...saved, format: "other" })).status,
    400,
  );
  assert.equal(
    readMaster({ ...p, outputFormat: undefined }).outputFormat,
    "MP4",
  );
  assert.deepEqual(resolveProject(readMaster(p.graph, p), p.images), p);
  assert.throws(() => resolveProject(preset));
});
test("contract has desktop fields, SDK defaults and inspector bounds", async () => {
  const res = await GET(new Request("http://localhost/api/v1/contract"), {
    params: Promise.resolve({ action: "contract" }),
  });
  const data = await res.json();
  assert.deepEqual(data, JSON.parse(JSON.stringify(contract())));
  assert.equal(
    data.schema.properties.graph.properties.seed.maximum,
    4294967295,
  );
  for (const def of definitions) {
    const node = stage(def.type, "one");
    for (const k of ["strength", "rate"] as const) {
      const spec = def.parameters[k];
      assert.equal(node[k], spec.default);
      for (const v of [spec.min, spec.max])
        edit({ ...g, nodes: [node] }, ["one"], { [k]: v });
      assert.throws(() =>
        edit({ ...g, nodes: [node] }, ["one"], { [k]: spec.max + spec.step }),
      );
    }
  }
  assert.throws(
    () => graph.parse({ ...g, nodes: [{ ...g.nodes[0], parent: "missing" }] }),
    /missing group missing/,
  );
});
test(
  "preview worker renders transferred frames and invalidates assignment on seed change",
  { timeout: 15000 },
  async () => {
    const worker = new Worker(new URL("./worker-bridge.ts", import.meta.url));
    try {
      worker.postMessage({ w, h, buffers: [a, b] });
      for (const value of [
        g,
        presets.Entropy,
        { ...presets.Entropy, seed: 52 },
        presets["Gravity well"],
        { ...g, mapping: "Mirror" as const },
      ]) {
        const received = once(worker, "message");
        worker.postMessage({ graph: value, t: 0.4 });
        const [result] = await received;
        assert.deepEqual(result.pixels, renderer(value, w, h, a, b)(0.4));
      }
    } finally {
      await worker.terminate();
    }
  },
);
test("preview coalesces seeks and drops obsolete graph frames", () => {
  const sent: number[] = [],
    painted: string[] = [];
  const q = scheduler(
    (job) => sent.push(job.t),
    (result) => painted.push(result.backend),
  );
  const result = { pixels: new Uint8ClampedArray(), backend: "CPU" };
  q.submit({ graph: g, t: 0.1 });
  q.submit({ graph: g, t: 0.3 });
  q.submit({ graph: presets.Entropy, t: 0.9 });
  q.finish(result);
  assert.deepEqual(sent, [0.1, 0.9]);
  assert.deepEqual(painted, []);
  q.finish(result);
  assert.equal(painted.length, 1);
});
test("accelerator mismatch and device loss both recover with exact CPU output", async () => {
  const cpu = renderer(g, w, h, a, b);
  for (const bad of [true, false]) {
    let calls = 0,
      disposed = 0;
    const draw = preview({ w, h, buffers: [a, b] }, async () => ({
      dispose() {
        disposed++;
      },
      async draw(t: number) {
        if (calls++) throw Error("device lost");
        return bad ? new Uint8ClampedArray(a.length) : cpu(t);
      },
    }));
    for (const t of [0, 0.25, 0.57, 0.9, 1])
      assert.deepEqual((await draw({ graph: g, t })).pixels, cpu(t));
    assert.equal(disposed, 1);
  }
});
test("whirlpool preserves opaque constant fields, boundaries and invalid-map checks", () => {
  const white = new Uint8Array(w * h * 4).fill(255);
  const fn = renderer(g, w, h, white, white);
  for (const t of [0.1, 0.3, 0.5, 0.8])
    assert.deepEqual(fn(t), new Uint8ClampedArray(white));
  const fixed: Graph = { ...g, delay: 0 };
  const buf = renderer(fixed, w, h, a, a)(0.5);
  assert.deepEqual([...buf.slice(0, 4)], [...a.slice(0, 4)]);
  assert.notDeepEqual([...buf], [...a]);
  assert.throws(() => renderer(g, w, h, a, b, new Uint32Array(w * h)));
  assert.throws(() => renderer(g, 6.5, 22, a, b));
});
test("whole-file API edits preserve fields and validate group transactions", async () => {
  const file = readMaster(g);
  const wrap = await post("edit", {
    project: file,
    ids: ["a"],
    newGroup: "all",
  });
  const wrapped = await wrap.json();
  const changed = await (
    await post("edit", {
      project: wrapped,
      ids: ["all"],
      patch: { strength: 0.24 },
    })
  ).json();
  assert.deepEqual(changed, {
    ...file,
    graph: edit(group(g, ["a"], "all"), ["all"], { strength: 0.24 }),
  });
  for (const invalid of [
    { patch: {} },
    { newGroup: "all", patch: { enabled: true } },
    { patch: { parent: "all" } },
  ]) {
    assert.equal(
      (await post("edit", { project: wrapped, ids: ["all"], ...invalid }))
        .status,
      400,
    );
  }
});
test("prepared identity reproduces the same direct reconstruction", () => {
  const map = Uint32Array.from({ length: w * h }, (_, i) => i);
  assert.deepEqual(
    renderer(g, w, h, a, b, map)(0.42),
    renderer(g, w, h, a, b)(0.42),
  );
});
