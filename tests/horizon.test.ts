import { test } from "node:test";
import assert from "node:assert/strict";
import { correspondence, presets } from "@morffxx/sdk";

// Research fixture only. Two equal-area horizons tilted in opposite directions.
// The destination reverses sky/ground contrast, defeating brightness alone.
test("measure horizon crossings with and without a known landscape line", () => {
  const w = 16,
    h = 16,
    n = w * h;
  const sky = (i: number, flip: boolean) =>
    Math.floor(i / w) < (flip ? 16 - (i % w) : 1 + (i % w));
  function image(flip: boolean) {
    const rgba = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const v = (sky(i, flip) !== flip ? 180 : 20) + (i % w);
      rgba.set([v, v, v, 255], 4 * i);
    }
    return rgba;
  }
  const a = image(false),
    b = image(true);
  const baseline = correspondence(
    { ...presets["Golden bloom"], mapping: "Luminance" },
    w,
    h,
    a,
    b,
  );
  // A known two-region mask precedes luminance, with stable raster ties.
  function order(img: Uint8Array, flip: boolean) {
    const key = (i: number) => Number(sky(i, flip)) * 256 + img[4 * i];
    return Array.from({ length: n }, (_, i) => i).sort(
      (i, j) => key(i) - key(j),
    );
  }
  const aligned = new Uint32Array(n),
    dst = order(b, true);
  order(a, false).forEach((i, k) => (aligned[i] = dst[k]));
  const crossings = (m: Uint32Array) =>
    m.filter((j, i) => sky(i, false) !== sky(j, true)).length;
  assert.equal(new Set(aligned).size, n);
  assert.equal(crossings(baseline), 240);
  assert.equal(crossings(aligned), 0);
});
