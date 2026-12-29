import { presets, renderer } from "@morffxx/sdk";
import { cpus, platform, release } from "node:os";
for (const w of [640, 1280, 1920, 2560, 3840, 4096]) {
  const h = w === 4096 ? 2160 : (w * 9) / 16,
    a = new Uint8Array(w * h * 4).fill(255);
  const start = performance.now(),
    frame = renderer(presets["Gravity well"], w, h, a, a);
  const ready = performance.now();
  frame(0.5);
  console.log(
    JSON.stringify({
      os: platform() + release(),
      cpu: cpus()[0].model,
      backend: "CPU",
      preset: "Gravity well",
      seed: 161803,
      w,
      h,
      prepareMs: ready - start,
      frameMs: performance.now() - ready,
      rss: process.memoryUsage().rss,
    }),
  );
}
