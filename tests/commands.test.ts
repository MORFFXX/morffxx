import test from "node:test";
import assert from "node:assert/strict";
import { plan, isCommand } from "@morffxx/sdk/commands";
import { presets, readMaster } from "@morffxx/sdk";
import { executeWebCommand } from "../apps/studio/app/web-command.ts";
import { POST } from "../apps/studio/app/api/v1/[action]/route.ts";
const file = readMaster(presets["Golden bloom"]);
const images: [string, string] = [
  "data:image/png;base64,AAAA",
  "data:image/jpeg;base64,BBBB",
];
const options = {
  signal: new AbortController().signal,
  name: "output",
  request: async () => {
    throw Error("Unexpected request");
  },
};
test("web edit creates a reusable master without changing the workspace", async () => {
  const r = await executeWebCommand("edit", file, {
    ...options,
    operation: { ids: ["a", "b"], newGroup: "all" },
  });
  const grouped = JSON.parse(await r.blob.text());
  assert.equal(grouped.graph.nodes[0].parent, "all");
  assert.equal(file.graph.nodes[0].parent, null);
  assert.equal(grouped.images, undefined);
  assert.equal(r.name, "output.morffxx");
  await assert.rejects(
    executeWebCommand("edit", grouped, {
      ...options,
      operation: { ids: ["all"], patch: { parent: "all" } },
    }),
    /cycle/,
  );
});
test("web workspace binds images explicitly and redacts master previews", async () => {
  const output = await executeWebCommand("init", file, {
    ...options,
    name: "a/b.png",
    images,
  });
  assert.equal(output.name, "a_b.morffxx");
  assert.deepEqual(JSON.parse(await output.blob.text()).images, images);
  assert.equal(JSON.parse(output.text!).images, undefined);
  await assert.rejects(
    executeWebCommand("preview", file, options),
    /two images/,
  );
  await assert.rejects(
    executeWebCommand("validate", { ...file, width: 0 }, options),
  );
});
test("render and preview override format, export follows it and t is bounded", () => {
  const input = { ...file, images, outputFormat: "PNG" };
  assert.equal(plan("render", input).kind, "mp4");
  assert.equal(plan("export", input).kind, "png");
  assert.equal(plan("export", { ...file, images }).kind, "mp4");
  assert.equal(plan("preview", { ...file, images }).kind, "png");
  assert.throws(() => plan("preview", input, { t: 1.1 }), /Progress/);
});
test("cancelled jobs never issue requests, diagnostics reject executable input", async () => {
  const stop = new AbortController();
  stop.abort();
  await assert.rejects(
    executeWebCommand("doctor", undefined, { ...options, signal: stop.signal }),
    { name: "AbortError" },
  );
  assert.equal(isCommand("toString"), false);
  const body = JSON.stringify({ path: "/tmp/ignored" });
  const response = await POST(
    new Request("http://localhost/api/v1/doctor", {
      method: "POST",
      headers: {
        host: "localhost",
        "content-type": "application/json",
        "content-length": String(body.length),
      },
      body,
    }),
    { params: Promise.resolve({ action: "doctor" }) },
  );
  assert.equal(response.status, 400);
});
