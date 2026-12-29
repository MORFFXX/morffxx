import { reserve, parseBody, BodyError } from "../budget.ts";
import { z } from "zod";
import {
  graph,
  applyOperation,
  editMaster,
  definitions,
  controls,
  effects,
  presets,
  contract,
  readMaster,
  resolveProject,
  imagePair,
  frames,
  asset,
} from "@morffxx/sdk";
import {
  doctor,
  normalize,
  png,
  video,
} from "../../../../../../packages/sdk/node.ts";
type Context = { params: Promise<{ action: string }> };
function failure(error: string, status = 400) {
  return Response.json({ error }, { status });
}
export async function GET(_: Request, c: Context) {
  switch ((await c.params).action) {
    case "contract":
      return Response.json(contract());
    case "health":
      return Response.json({ backend: "CPU" });
    case "nodes":
      return Response.json({
        effects,
        definitions,
        controls,
        strength: [controls.strength.min, controls.strength.max],
        rate: [controls.rate.min, controls.rate.max],
      });
    case "presets":
      return Response.json(presets);
    default:
      return failure("Unknown endpoint", 404);
  }
}
export async function POST(req: Request, c: Context) {
  const host = req.headers.get("host") || "",
    origin = req.headers.get("origin");
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
    (origin && origin !== "http://" + host)
  )
    return failure("Local only", 403);
  const { action } = await c.params;
  if (
    ![
      "doctor",
      "master",
      "edit",
      "normalize",
      "validate",
      "frame",
      "video",
    ].includes(action)
  )
    return failure("Unknown endpoint", 404);
  const length = Number(req.headers.get("content-length"));
  const max =
    action === "doctor"
      ? 1024
      : action === "normalize"
        ? 16_001_024
        : 33_000_000;
  if (
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json" ||
    !Number.isSafeInteger(length) ||
    length <= 0 ||
    length > max
  )
    return failure("Expected bounded JSON", 413);
  const release = reserve(action, length);
  if (!release)
    return failure("Local service busy. Retry after the current request.", 429);
  try {
    const body = await parseBody(req, length);
    if (action === "doctor") {
      z.strictObject({}).parse(body);
      return Response.json({ tools: await doctor() });
    }
    if (action === "master") return Response.json(readMaster(body));
    if (action === "edit") {
      const { graph: input, project, ...op } = body;
      if ((project === undefined) === (input === undefined))
        return failure("Supply either project or graph");
      return Response.json(
        project !== undefined
          ? editMaster(readMaster(project), op)
          : applyOperation(graph.parse(input), op),
      );
    }
    if (action === "normalize") {
      const { image, width, height } = z
        .object({
          image: asset,
          width: z.int().positive().max(1024),
          height: z.int().positive().max(1024),
        })
        .parse(body);
      return new Response(
        new Uint8Array(await normalize(image, width, height)),
      );
    }
    const file = readMaster(body.project);
    if (action === "validate")
      return Response.json({ valid: true, needsImages: !file.images });
    if (!file.images && !body.images)
      return failure("Supply two images for this preset");
    const p = resolveProject(
      file,
      body.images === undefined ? undefined : imagePair.parse(body.images),
    );
    if (action === "frame")
      return new Response(
        new Uint8Array(
          await png(p, z.number().min(0).max(1).default(0).parse(body.t)),
        ),
        {
          headers: { "Content-Type": "image/png" },
        },
      );
    if (action === "video") {
      if (frames(p) * p.width * p.height > 1200000000)
        return failure("Reduce duration or dimensions");
      return new Response(new Uint8Array(await video(p, req.signal)), {
        headers: { "Content-Type": "video/mp4" },
      });
    }
    return failure("Unknown endpoint", 404);
  } catch (e) {
    if (req.signal.aborted) return failure("Request cancelled", 499);
    if (e instanceof BodyError) return failure(e.message, 413);
    if (e instanceof Error && e.name === "TimeoutError")
      return failure("Request timed out", 408);
    if (e instanceof SyntaxError) return failure("Expected valid JSON");
    return failure(
      e instanceof z.ZodError
        ? e.issues[0].message
        : e instanceof Error && e.message.includes("even")
          ? e.message
          : "Check image, graph, resolution or local codecs",
    );
  } finally {
    release();
  }
}
