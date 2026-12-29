import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../apps/studio/app/api/v1/[action]/route.ts";
import { reserve } from "../apps/studio/app/api/v1/budget.ts";
import { normalize, video } from "@morffxx/sdk/node";
import { presets, type Project } from "@morffxx/sdk";
function post(
  action: string,
  body: string,
  length = Buffer.byteLength(body),
  signal?: AbortSignal,
) {
  return POST(
    new Request("http://localhost/api/v1/" + action, {
      method: "POST",
      body,
      signal,
      headers: {
        host: "localhost",
        "content-type": "application/json",
        "content-length": String(length),
      },
    }),
    { params: Promise.resolve({ action }) },
  );
}
test("bounded service rejects size mismatches and releases slots after cancellation", async () => {
  for (const length of [1, 4, 1.5, 33000001])
    assert.equal((await post("frame", "{}", length)).status, 413);
  assert.equal((await post("frame", "{")).status, 400);
  const c = new AbortController();
  c.abort();
  assert.equal((await post("frame", "{}", 2, c.signal)).status, 499);
  const release = reserve("video", 33_000_000)!;
  try {
    assert.equal((await post("frame", "{}")).status, 429);
    assert.equal((await post("video", "{}")).status, 429);
    const metadata = reserve("master", 33_000_000)!;
    try {
      assert.equal(reserve("edit", 33_000_000), undefined);
    } finally {
      metadata();
    }
  } finally {
    release();
    release();
  }
  assert.equal((await post("frame", "{}")).status, 400);
  assert.equal((await post("unknown", "{}")).status, 404);
});
test("video cancellation precedes image decoding, normalization rejects invalid dimensions and signatures", async () => {
  const p: Project = {
    images: ["data:image/png;base64,AA==", "data:image/jpeg;base64,AA=="],
    graph: presets.Entropy,
    width: 100,
    height: 100,
    duration: 1,
    fps: 24,
  };
  const c = new AbortController();
  c.abort();
  await assert.rejects(video(p, c.signal), { name: "AbortError" });
  await assert.rejects(normalize(p.images[0], 4096, 4096), /dimensions/);
  await assert.rejects(normalize(p.images[1], 10, 10), /Expected PNG or JPEG/);
});
