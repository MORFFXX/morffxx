import test from "node:test";
import assert from "node:assert/strict";
import {
  presets,
  graph,
  renderer,
  matches,
  correspondence,
  group,
  edit,
  compile,
  frames,
  frameProgress,
  schema,
} from "@morffxx/sdk";
import { POST } from "../apps/studio/app/api/v1/[action]/route.ts";
import sharp from "sharp";
import { normalize, asImage, png } from "../packages/sdk/node.ts";
const g = presets["Golden bloom"];
const a = Uint8Array.from({ length: 140 }, (_, i) => i * 13),
  b = a.slice().reverse();
for (const mapping of matches)
  test(mapping + " permutation", () => {
    for (let w = 1; w <= 7; w++)
      for (let h = 1; h <= 5; h++) {
        const m = correspondence({ ...g, mapping }, w, h, a, b);
        assert.deepEqual(
          [...m].sort((x, y) => x - y),
          Array.from({ length: w * h }, (_, i) => i),
        );
        assert.deepEqual(m, correspondence({ ...g, mapping }, w, h, a, b));
      }
  });
for (const [name, value] of Object.entries(presets))
  test(name + " endpoints and replay", () => {
    const render = renderer(value, 7, 5, a, b);
    assert.deepEqual([...render(0)], [...a]);
    assert.deepEqual([...render(1)], [...b]);
    assert.deepEqual(
      render(0.47),
      renderer(
        graph.parse(JSON.parse(JSON.stringify(value))),
        7,
        5,
        a,
        b,
      )(0.47),
    );
    assert.notDeepEqual(render(0.5), render(0));
    assert.throws(() => render(NaN));
  });
test("nested group bypass and cycle rejection", () => {
  const grouped = group(group(g, ["a", "b"], "inner"), ["inner"], "outer");
  assert.deepEqual(compile(edit(grouped, ["outer"], { enabled: false })), []);
  assert.throws(() => edit(grouped, ["outer"], { parent: "inner" }));
  assert.throws(() => edit(g, ["a"], { strength: 2 }));
  assert.notDeepEqual(
    renderer(grouped, 7, 5, a, b)(0.5),
    renderer(edit(grouped, ["outer"], { strength: 0 }), 7, 5, a, b)(0.5),
  );
});
test("JPEG orientation, contain, alpha and lossless project endpoints", async () => {
  const input = sharp({
    create: { width: 10, height: 5, channels: 3, background: "red" },
  });
  const jpeg = asImage(
    await input.jpeg().withMetadata({ orientation: 6 }).toBuffer(),
  );
  const src = await normalize(jpeg, 10, 10);
  assert.equal(src[3], 0);
  assert.equal(src[23], 255);
  const dest = asImage(
    await sharp({
      create: { width: 10, height: 10, channels: 4, background: "#ffff0080" },
    })
      .png()
      .toBuffer(),
  );
  const p = schema.parse({
    width: 10,
    height: 10,
    images: [jpeg, dest],
    graph: g,
    fps: 24,
    duration: 0.1,
  });
  assert.equal(frames(p), 2);
  for (const i of [0, 1])
    assert.deepEqual(
      await sharp(await png(p, i))
        .raw()
        .toBuffer(),
      await normalize(p.images[i], 10, 10),
    );
  assert.throws(() => schema.parse({ ...p, width: 1 }));
});
test("API groups, edits and denies foreign origin", async () => {
  async function call(data: unknown, origin = "http://localhost") {
    const body = JSON.stringify(data);
    return POST(
      new Request("http://localhost/api/v1/edit", {
        method: "POST",
        body,
        headers: {
          origin,
          host: "localhost",
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
      }),
      { params: Promise.resolve({ action: "edit" }) },
    );
  }
  const grouped = await (
    await call({ graph: g, ids: ["a", "b"], newGroup: "both" })
  ).json();
  assert.equal(
    compile(
      await (
        await call({ graph: grouped, ids: ["both"], patch: { enabled: false } })
      ).json(),
    ).length,
    0,
  );
  assert.equal((await call({}, "https://invalid.example")).status, 403);
  assert.equal(
    (await call({ graph: g, ids: ["a"], patch: { strength: 9 } })).status,
    400,
  );
});
test("wrapping ancestors and descendants preserves nested membership", () => {
  const inner = group(g, ["a"], "one"),
    outer = group(inner, ["one"], "two");
  const wrapped = group(outer, ["a", "two", "b"], "all");
  assert.equal(wrapped.nodes.find((x) => x.id === "a")?.parent, "one");
  assert.equal(compile(edit(wrapped, ["all"], { enabled: false })).length, 0);
  assert.throws(() => group(inner, ["new"], "new"));
});
test("shared integer frame sampling includes both endpoints", () => {
  assert.equal(frameProgress(0, 150), 0);
  assert.equal(frameProgress(149, 150), 1);
  assert.equal(frameProgress(74, 150), 74 / 149);
  for (const i of [-1, NaN, 0.5, 150])
    assert.throws(() => frameProgress(i, 150), RangeError);
  assert.throws(() => frameProgress(0, 1), RangeError);
});
