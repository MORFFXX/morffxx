// Inverse reconstruction for a single direct whirlpool. One sample footprint per output.
export function whirlpool(
  w: number,
  h: number,
  a: Uint8Array,
  b: Uint8Array,
  seed: number,
  delay: number,
  strength: number,
  rate: number,
  t: number,
) {
  const out = new Uint8ClampedArray(w * h * 4);
  const short = Math.min(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = Math.max(
        0,
        Math.min(
          1,
          (t -
            delay *
              (0.5 + 0.5 * Math.sin((6 * x) / w + (4 * y) / h + (seed % 31)))) /
            (1 - delay),
        ),
      );
      const dx = x + 0.5 - w * 0.5,
        dy = y + 0.5 - h * 0.5;
      const rim = Math.max(0, 1 - (4 * (dx * dx + dy * dy)) / (short * short));
      const pull = u === 1 ? 0 : Math.sin(Math.PI * u) * strength * rim * rim;
      const angle = rate * pull,
        scale = 1 + 0.6 * pull;
      const c = scale * Math.cos(angle),
        s = scale * Math.sin(angle);
      const sx = c * dx + s * dy + w * 0.5 - 0.5,
        sy = c * dy - s * dx + h * 0.5 - 0.5;
      const ix = Math.floor(sx),
        iy = Math.floor(sy);
      let red = 0,
        green = 0,
        blue = 0,
        alpha = 0;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const src =
            4 *
            (Math.max(0, Math.min(h - 1, iy + j)) * w +
              Math.max(0, Math.min(w - 1, ix + i)));
          const k = (1 - Math.abs(sx - ix - i)) * (1 - Math.abs(sy - iy - j));
          const A = k * (1 - u) * a[src + 3],
            B = k * u * b[src + 3];
          red += A * a[src] + B * b[src];
          green += A * a[src + 1] + B * b[src + 1];
          blue += A * a[src + 2] + B * b[src + 2];
          alpha += A + B;
        }
      const q = 4 * (y * w + x);
      if (alpha > 0) {
        out[q] = red / alpha;
        out[q + 1] = green / alpha;
        out[q + 2] = blue / alpha;
        out[q + 3] = alpha;
      }
    }
  return out;
}
