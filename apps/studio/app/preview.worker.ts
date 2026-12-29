import { preview, type Input, type Job } from "./preview.ts";
let draw: ReturnType<typeof preview>;
self.onmessage = async ({ data }: MessageEvent<Input | Job>) => {
  if ("buffers" in data) {
    draw = preview(data);
    return;
  }
  try {
    const result = await draw(data);
    self.postMessage(result, { transfer: [result.pixels.buffer] });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
