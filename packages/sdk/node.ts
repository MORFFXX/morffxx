import sharp from "sharp";
import { promisify } from "node:util";
import { spawn, execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import {
  renderer,
  frames,
  frameProgress,
  schema,
  asset,
  type Project,
  type Master,
  resolveProject,
} from "./index.ts";
export function tool(name: string) {
  const local = join(homedir(), "pinokio/bin/miniforge/bin", name);
  return process.env[name.toUpperCase()] || (existsSync(local) ? local : name);
}
export async function doctor() {
  return Promise.all(
    (["ffmpeg", "ffprobe"] as const).map(async (name) => {
      try {
        const { stdout } = await promisify(execFile)(tool(name), ["-version"], {
          timeout: 5000,
          maxBuffer: 128 * 1024,
        });
        return { name, available: true, version: stdout.split(/\r?\n/)[0] };
      } catch {
        return {
          name,
          available: false,
          version: "Unavailable. Check installation and PATH.",
        };
      }
    }),
  );
}
export function asImage(bytes: Buffer) {
  return (
    "data:image/" +
    (bytes[0] === 137 ? "png" : "jpeg") +
    ";base64," +
    bytes.toString("base64")
  );
}
export async function normalize(image: string, width: number, height: number) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 4096 ||
    height > 4096 ||
    width * height > 8847360
  )
    throw Error("Invalid output dimensions");
  const bytes = Buffer.from(asset.parse(image).split(",")[1], "base64");
  if (
    bytes.length < 8 ||
    (image.startsWith("data:image/jpeg;")
      ? !(bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
      : !bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
  )
    throw Error("Expected PNG or JPEG");
  return sharp(bytes, { limitInputPixels: 40000000 })
    .rotate()
    .resize(width, height, { fit: "contain", background: "#00000000" })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer();
}
export async function prepare(input: Project | Master) {
  const p = "format" in input ? resolveProject(input) : schema.parse(input),
    { graph, width, height, images } = p;
  return renderer(
    graph,
    width,
    height,
    await normalize(images[0], width, height),
    await normalize(images[1], width, height),
  );
}
export async function png(p: Project | Master, t: number) {
  return sharp((await prepare(p))(t), {
    raw: { width: p.width, height: p.height, channels: 4 },
  })
    .png()
    .toBuffer();
}
export async function video(input: Project | Master, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const p = "format" in input ? resolveProject(input) : input;
  const { width: w, height: h, fps } = schema.parse(p),
    count = frames(p);
  if (w % 2 || h % 2) throw Error("H.264 requires even dimensions");
  const render = await prepare(p),
    dir = await mkdtemp(join(tmpdir(), "morffxx-")),
    path = join(dir, "clip.mp4");
  try {
    signal?.throwIfAborted();
    const child = spawn(
      tool("ffmpeg"),
      [
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        w + "x" + h,
        "-r",
        String(fps),
        "-i",
        "pipe:0",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "17",
        "-movflags",
        "+faststart",
        "-fs",
        "250M",
        path,
      ],
      { signal, timeout: 600000 },
    );
    const closed = new Promise<void>((resolve) =>
      child.once("close", () => resolve()),
    );
    let error = "";
    child.stderr.on("data", (b) => (error = (error + b).slice(-500)));
    const done = new Promise<void>((ok, fail) => {
      child.once("error", fail);
      child.once("close", (code) =>
        code ? fail(Error(error || "Encoding failed")) : ok(),
      );
    });
    async function* stream() {
      for (let i = 0; i < count; i++) {
        signal?.throwIfAborted();
        const frame = render(frameProgress(i, count));
        for (let j = 0; j < frame.length; j += 4)
          if (frame[j + 3] < 255)
            for (let c = 0; c < 3; c++) frame[j + c] *= frame[j + 3] / 255;
        yield Buffer.from(frame.buffer);
      }
    }
    try {
      await Promise.all([done, pipeline(stream(), child.stdin, { signal })]);
    } finally {
      if (child.exitCode === null && child.signalCode === null)
        child.kill("SIGKILL");
      await closed;
    }
    signal?.throwIfAborted();
    const { stdout } = await promisify(execFile)(
      tool("ffprobe"),
      ["-v", "error", "-show_streams", "-of", "json", path],
      { timeout: 30000, signal },
    );
    const meta = JSON.parse(stdout).streams[0];
    if (
      meta.width !== w ||
      meta.height !== h ||
      meta.codec_name !== "h264" ||
      meta.pix_fmt !== "yuv420p" ||
      +meta.nb_frames !== count ||
      meta.avg_frame_rate !== fps + "/1" ||
      !Number.isFinite(+meta.duration) ||
      Math.abs(+meta.duration - count / fps) > 0.001
    )
      throw Error("Unexpected video metadata");
    return await readFile(path, { signal });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
