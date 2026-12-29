import sharp from "sharp";
import { presets } from "@morffxx/sdk";
import { asImage, prepare } from "../packages/sdk/node.ts";
import { readFile, mkdir } from "node:fs/promises";
await mkdir("out", { recursive: true });
const images: [string, string] = [
  asImage(await readFile("apps/studio/public/0.png")),
  asImage(await readFile("apps/studio/public/1.png")),
];
const layers: sharp.OverlayOptions[] = [];
let top = 0;
for (const graph of Object.values(presets)) {
  const render = await prepare({
    width: 176,
    height: 100,
    graph,
    images,
    duration: 1,
    fps: 24,
  });
  let left = 0;
  for (const t of [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1]) {
    layers.push({
      input: Buffer.from(render(t)),
      raw: { width: 176, height: 100, channels: 4 },
      left,
      top,
    });
    left += 178;
  }
  top += 102;
}
await sharp({
  create: { width: 1602, height: 612, channels: 3, background: "#101013" },
})
  .composite(layers)
  .png()
  .toFile("out/review.png");
