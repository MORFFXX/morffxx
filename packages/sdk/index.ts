import { whirlpool } from "./whirlpool.ts";
import { z } from "zod";
export const effects = [
  "Bloom",
  "Spiral",
  "Vortex",
  "Wave",
  "Scatter",
  "Whirlpool",
  "Group",
] as const;
export const matches = [
  "Direct",
  "Permutation",
  "Luminance",
  "Radial",
  "Mirror",
] as const;
export const controls = {
  strength: { min: 0, max: 1, step: 0.01, label: "Strength" },
  rate: { min: -12, max: 12, step: 0.01, label: "Rate" },
  delay: { min: 0, max: 0.9, step: 0.01, label: "Departure spread" },
} as const;
const labels: Record<(typeof effects)[number], [string, string]> = {
  Bloom: ["Rotation · rad", "Attract pixels to a golden-angle disk."],
  Spiral: ["Winding", "Arrange four rotating arms."],
  Vortex: ["Twist · rad", "Rotate with exponential radial falloff."],
  Wave: ["Frequency", "Bend horizontal and vertical coordinates in sequence."],
  Scatter: ["Phase · rad", "Scatter using two seeded pixel fields."],
  Whirlpool: [
    "Twist · rad",
    "Pull inward and twist inside a smooth circular boundary.",
  ],
  Group: ["Rate multiplier", "Multiply all descendant strengths and rates."],
};
export const definitions = effects.map((type) => ({
  type,
  id: "morffxx.motion." + type.toLowerCase(),
  version: "1.0.0",
  category: type === "Group" ? "Group" : "Motion",
  description: labels[type][1],
  purpose: labels[type][1],
  formula: (
    {
      Bloom:
        "golden-angle attractor blended by strength * sin(pi * localProgress)",
      Spiral:
        "four-arm polar attractor blended by strength * sin(pi * localProgress)",
      Vortex:
        "radius-decaying rotation blended by strength * sin(pi * localProgress)",
      Wave: "cross-coupled sinusoidal displacement blended by strength * sin(pi * localProgress)",
      Scatter:
        "seeded coordinate displacement blended by strength * sin(pi * localProgress)",
      Whirlpool:
        "compact smooth radial pull and twist blended by strength * sin(pi * localProgress)",
      Group: "multiplies descendant strength and rate",
    } satisfies Record<(typeof effects)[number], string>
  )[type],
  sockets: { inputs: ["Position", "Progress"], outputs: ["Position"] },
  backends: ["typescript-cpu"],
  cost: type === "Group" ? "constant per descendant" : "constant per pixel",
  parameters: {
    strength: { ...controls.strength, default: type === "Group" ? 1 : 0.6 },
    rate: {
      ...controls.rate,
      label: labels[type][0],
      default: type === "Group" ? 1 : 3,
    },
  },
}));
function range(key: keyof typeof controls) {
  const { min, max } = controls[key];
  return z.number().min(min).max(max);
}
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);

const node = z.strictObject({
  id,
  type: z.enum(effects),
  parent: id.nullable(),
  enabled: z.boolean(),
  strength: range("strength"),
  rate: range("rate"),
});
export type Stage = z.infer<typeof node>;
export const graph = z
  .strictObject({
    version: z.literal(1),
    seed: z.uint32(),
    mapping: z.enum(matches),
    delay: range("delay"),
    nodes: z.array(node).max(64),
  })
  .superRefine(({ nodes }, ctx) => {
    const lookup = new Map(nodes.map((n) => [n.id, n]));
    nodes.forEach((node, i) => {
      function problem(key: string, message: string) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", i, key],
          message: "Node " + (i + 1) + " (" + node.id + "): " + message,
        });
      }
      if (lookup.get(node.id) !== node) return problem("id", "duplicate ID");
      const seen = new Set([node.id]);
      let parent = node.parent;
      while (parent !== null) {
        if (seen.has(parent))
          return problem("parent", "group cycle via " + parent);
        const next = lookup.get(parent);
        if (!next || next.type !== "Group")
          return problem("parent", "missing group " + parent);
        seen.add(parent);
        parent = next.parent;
      }
    });
  });
export type Graph = z.infer<typeof graph>;
const dim = z.int().min(2).max(4096);
export const asset = z
  .string()
  .max(16000000)
  .regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/);
export const imagePair = z.tuple([asset, asset]);
const settings = {
  graph,
  width: dim,
  height: dim,
  fps: z.int().min(1).max(120),
  duration: z.number().min(0.1).max(60),
};
const fits = (p: { width: number; height: number }) =>
  p.width * p.height <= 8847360;
const outputFormat = z.enum(["MP4", "PNG"]);
// Render requests always need a pair. A master preset can be stored without one.
export const schema = z
  .strictObject({
    ...settings,
    outputFormat: outputFormat.optional(),
    images: imagePair,
  })
  .refine(fits, "Over pixel budget");
export type Project = z.infer<typeof schema>;
export const master = z
  .strictObject({
    format: z.literal("morffxx"),
    version: z.literal(1),
    ...settings,
    outputFormat,
    images: imagePair.optional(),
  })
  .refine(fits, "Over pixel budget");
export type Master = z.infer<typeof master>;
export const defaults = {
  width: 1280,
  height: 720,
  duration: 3,
  fps: 24,
  outputFormat: "MP4" as const,
};
export function readMaster(input: unknown, base?: Project): Master {
  if (input && typeof input === "object" && "format" in input)
    return master.parse(input);
  if (input && typeof input === "object" && "graph" in input) {
    const p = schema.parse(input);
    return master.parse({
      format: "morffxx",
      version: 1,
      ...p,
      outputFormat: p.outputFormat ?? "MP4",
    });
  }
  const { width, height, duration, fps, outputFormat } = base ?? defaults;
  return master.parse({
    format: "morffxx",
    version: 1,
    width,
    height,
    duration,
    fps,
    outputFormat: outputFormat ?? "MP4",
    graph: graph.parse(input),
  });
}
export function serialize(project: Project | Master, includeImages = true) {
  const file = readMaster(project);
  if (!includeImages) delete file.images;
  return JSON.stringify(file, null, 2);
}
export function resolveProject(
  file: Master,
  images?: Project["images"],
): Project {
  const {
    graph,
    width,
    height,
    fps,
    duration,
    outputFormat,
    images: embedded,
  } = master.parse(file);
  if (!images && !embedded) throw Error("Supply two images for this preset");
  return schema.parse({
    graph,
    width,
    height,
    fps,
    duration,
    outputFormat,
    images: images ?? embedded,
  });
}
export const operation = z
  .strictObject({
    ids: z.array(id).min(1).max(64),
    patch: node
      .pick({ strength: true, rate: true, enabled: true, parent: true })
      .partial()
      .refine((data) => Object.keys(data).length > 0, "Empty patch")
      .optional(),
    newGroup: id.optional(),
  })
  .refine(
    (op) => (op.newGroup === undefined) !== (op.patch === undefined),
    "Supply either patch or newGroup",
  );
export function applyOperation(g: Graph, data: unknown) {
  const { ids, newGroup, patch } = operation.parse(data);
  return newGroup !== undefined
    ? group(g, ids, newGroup)
    : edit(g, ids, patch!);
}
export function editMaster(file: Master, data: unknown) {
  const result = master.parse(file);
  result.graph = applyOperation(result.graph, data);
  return result;
}
export function contract() {
  return {
    schema: z.toJSONSchema(master),
    operation: z.toJSONSchema(operation),
    definitions,
    controls,
    mappings: matches,
    graphVersion: 1,
    nodeDefinitionVersion: "1.0.0",
    compatibility: { reads: [1], writes: [1], unknownFields: "reject" },
    defaults,
  };
}
export function stage(
  type: Stage["type"],
  id: string,
  strength = definitions.find((d) => d.type === type)!.parameters.strength
    .default,
  rate = definitions.find((d) => d.type === type)!.parameters.rate.default,
): Stage {
  return { type, id, strength, rate, enabled: true, parent: null };
}
function preset(mapping: Graph["mapping"], ...nodes: Stage[]): Graph {
  return {
    version: 1,
    seed: 161803,
    delay: mapping === "Permutation" ? 0.28 : 0.045,
    mapping,
    nodes,
  };
}
export const presets = {
  "Golden bloom": preset(
    "Direct",
    stage("Bloom", "a", 0.91, 2),
    stage("Vortex", "b", 0.28, 2),
  ),
  "Spiral atlas": preset(
    "Radial",
    stage("Spiral", "a", 0.98, 5),
    stage("Wave", "b", 0.09, 4),
  ),
  "Gravity well": preset("Direct", stage("Whirlpool", "a", 0.94, 8)),
  "Harmonic resonance": preset(
    "Direct",
    stage("Wave", "a", 0.67, 4),
    stage("Wave", "b", 0.29, -7),
  ),
  Entropy: preset("Permutation", stage("Scatter", "a", 0.76, 4)),
  "Chromatic drift": preset(
    "Luminance",
    stage("Wave", "a", 0.24, 2),
    stage("Vortex", "b", 0.34, -3),
  ),
};
export function edit(
  g: Graph,
  ids: string[],
  patch: Partial<Omit<Stage, "id" | "type">>,
): Graph {
  if (!ids.length || ids.some((id) => !g.nodes.some((n) => n.id === id)))
    throw Error("Unknown selection");
  return graph.parse({
    ...g,
    nodes: g.nodes.map((n) => (ids.includes(n.id) ? { ...n, ...patch } : n)),
  });
}
export function group(g: Graph, ids: string[], id: string) {
  graph.parse(g);
  if (!ids.length || g.nodes.some((n) => n.id === id))
    throw Error("Invalid group ID or selection");
  // Keep selected descendants in their subgroup when an ancestor is selected too.
  const roots = ids.filter((key) => {
    let ancestor = g.nodes.find((n) => n.id === key)?.parent;
    while (ancestor) {
      if (ids.includes(ancestor)) return false;
      ancestor = g.nodes.find((n) => n.id === ancestor)?.parent;
    }
    return true;
  });
  const parents = new Set(
    roots.map((key) => g.nodes.find((n) => n.id === key)?.parent ?? null),
  );
  const parent = parents.size === 1 ? [...parents][0] : null;
  return edit(
    {
      ...g,
      nodes: [
        ...g.nodes,
        {
          ...stage("Group", id, 1, 1),
          parent,
        },
      ],
    },
    roots,
    { parent: id },
  );
}
export function compile(g: Graph) {
  graph.parse(g);
  return g.nodes
    .filter((n) => n.type !== "Group")
    .map((n) => {
      let strength = n.enabled ? n.strength : 0,
        rate = n.rate;
      for (let parent = n.parent; parent; ) {
        const p = g.nodes.find((x) => x.id === parent)!;
        strength *= p.enabled ? p.strength : 0;
        rate = Math.max(-64, Math.min(64, rate * p.rate));
        parent = p.parent;
      }
      return { ...n, strength, rate };
    })
    .filter((n) => n.strength > 0);
}
export function random(i: number) {
  i = Math.imul(i ^ (i >>> 16), 0x7feb352d);
  i = Math.imul(i ^ (i >>> 15), 0x846ca68b);
  return ((i ^ (i >>> 16)) >>> 0) / 4294967296;
}
export function correspondence(
  g: Graph,
  w: number,
  h: number,
  a: Uint8Array,
  b: Uint8Array,
) {
  const N = w * h,
    m = new Uint32Array(N);
  if (g.mapping === "Direct" || g.mapping === "Permutation")
    for (let i = 0; i < N; i++) m[i] = i;
  if (g.mapping === "Permutation")
    for (let i = N - 1; i > 0; i--) {
      let j = Math.floor(random(g.seed ^ i) * (i + 1));
      const t = m[i];
      m[i] = m[j];
      m[j] = t;
    }
  if (g.mapping === "Mirror")
    for (let i = 0; i < N; i++) m[i] = i + w - 1 - 2 * (i % w);
  function rank(buf: Uint8Array, radial = false) {
    const bins = new Uint32Array(65536),
      keys = new Uint16Array(N),
      order = new Uint32Array(N);
    for (let i = 0; i < N; i++) {
      let j = i * 4;
      keys[i] = radial
        ? Math.hypot((i % w) + 0.5 - w / 2, Math.floor(i / w) + 0.5 - h / 2) *
          16
        : 54 * buf[j] + 183 * buf[j + 1] + 19 * buf[j + 2];
      bins[keys[i]]++;
    }
    let sum = 0;
    for (let i = 0; i < bins.length; i++) {
      const c = bins[i];
      bins[i] = sum;
      sum += c;
    }
    for (let i = 0; i < N; i++) order[bins[keys[i]]++] = i;
    return order;
  }
  if (g.mapping === "Luminance" || g.mapping === "Radial") {
    const src = rank(a, g.mapping === "Radial"),
      dst = g.mapping === "Radial" ? src : rank(b);
    for (let i = 0; i < N; i++)
      m[src[i]] = dst[g.mapping === "Radial" ? N - 1 - i : i];
  }
  return m;
}
export const frames = (p: Project) =>
  Math.max(2, Math.round(p.duration * p.fps));
export function frameProgress(index: number, count: number) {
  if (
    !Number.isSafeInteger(index) ||
    !Number.isSafeInteger(count) ||
    count < 2 ||
    index < 0 ||
    index >= count
  )
    throw new RangeError("Invalid frame index or count");
  return index / (count - 1);
}
export function renderer(
  g: Graph,
  w: number,
  h: number,
  a: Uint8Array,
  b: Uint8Array,
  prepared?: Uint32Array,
) {
  const nodes = compile(g),
    N = w * h,
    S = Math.min(w, h);
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w > 4096 ||
    h > 4096 ||
    !Number.isSafeInteger(N) ||
    N < 1 ||
    N > 8847360 ||
    a.length !== N * 4 ||
    b.length !== N * 4
  )
    throw Error("Invalid buffers");
  if (prepared) {
    if (prepared.length !== N) throw Error("Invalid mapping length");
    const seen = new Uint8Array(N);
    for (const [i, j] of prepared.entries()) {
      if (g.mapping === "Direct" && i !== j)
        throw Error("Expected direct mapping");
      if (j >= N || seen[j]) throw Error("Invalid mapping permutation");
      seen[j] = 1;
    }
  }
  if (
    g.mapping === "Direct" &&
    nodes.length === 1 &&
    nodes[0].type === "Whirlpool"
  ) {
    const { seed, delay } = g;
    const { strength, rate } = nodes[0];
    return (t: number) => {
      if (!Number.isFinite(t) || t < 0 || t > 1)
        throw Error("Progress outside timeline");
      if (t === 0 || t === 1) return new Uint8ClampedArray(t ? b : a);
      return whirlpool(w, h, a, b, seed, delay, strength, rate, t);
    };
  }
  const map = prepared ?? correspondence(g, w, h, a, b),
    acc = new Float32Array(N * 5),
    out = new Uint8ClampedArray(N * 4);
  return (t: number) => {
    if (!Number.isFinite(t) || !(t >= 0 && t <= 1))
      throw Error("Progress outside timeline");
    if (t === 0 || t === 1) return new Uint8ClampedArray(t ? b : a);
    acc.fill(0);
    for (let i = 0; i < N; i++) {
      const j = map[i],
        r = random(g.seed ^ i),
        u = Math.max(
          0,
          Math.min(
            1,
            (t -
              (g.mapping === "Permutation"
                ? r
                : 0.5 +
                  0.5 *
                    Math.sin(
                      (6 * (i % w)) / w +
                        (4 * Math.floor(i / w)) / h +
                        (g.seed % 31),
                    )) *
                g.delay) /
              (1 - g.delay),
          ),
        ),
        e = u === 1 ? 0 : Math.sin(Math.PI * u);
      let x = ((i % w) + ((j % w) - (i % w)) * u + 0.5 - w / 2) / S,
        y =
          (Math.floor(i / w) * (1 - u) + Math.floor(j / w) * u + 0.5 - h / 2) /
          S;
      for (const n of nodes) {
        const k = e * n.strength,
          f = n.rate;
        switch (n.type) {
          case "Bloom":
          case "Spiral": {
            const d = Math.sqrt(i / N),
              angle =
                (n.type === "Bloom"
                  ? i * Math.PI * (3 - Math.sqrt(5))
                  : d * f * 1.6 + ((i % 4) * Math.PI) / 2 + 0.13 * (r - 0.5)) +
                u * f +
                ((g.seed % 360) * Math.PI) / 180;
            x += k * (0.51 * d * Math.cos(angle) - x);
            y += k * (0.51 * d * Math.sin(angle) - y);
            break;
          }
          case "Whirlpool": {
            // Compact C1 radial profile. Both displacement and slope vanish at the rim.
            const rim = Math.max(0, 1 - (x * x + y * y) / 0.36);
            const pull = k * rim * rim;
            const angle = f * pull,
              scale = 1 - 0.42 * pull;
            const c = scale * Math.cos(angle),
              s = scale * Math.sin(angle),
              old = x;
            x = c * x - s * y;
            y = s * old + c * y;
            break;
          }
          case "Vortex": {
            const angle = k * f * Math.exp(-2 * Math.hypot(x, y)),
              c = Math.cos(angle),
              s = Math.sin(angle);
            const old = x;
            x = c * x - s * y;
            y = s * old + c * y;
            break;
          }
          case "Wave":
            x += 0.19 * k * Math.sin(6.283185 * (f * y + u));
            y += 0.16 * k * Math.cos(6.283185 * (f * x - u));
            break;
          case "Scatter":
            x += k * (r - 0.5) * Math.cos(u * f);
            y += k * (random(i ^ g.seed ^ 1234567) - 0.5) * Math.sin(u * f);
        }
      }
      x = x * S + w / 2 - 0.5;
      y = y * S + h / 2 - 0.5;
      const X = Math.floor(x),
        Y = Math.floor(y),
        A = (1 - u) * a[i * 4 + 3],
        B = u * b[j * 4 + 3];
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          if (X + dx < 0 || X + dx >= w || Y + dy < 0 || Y + dy >= h) continue;
          let q = ((Y + dy) * w + X + dx) * 5,
            weight = (1 - Math.abs(x - X - dx)) * (1 - Math.abs(y - Y - dy));
          for (let c = 0; c < 3; c++)
            acc[q + c] += weight * (a[i * 4 + c] * A + b[j * 4 + c] * B);
          acc[q + 3] += weight * (A + B);
          acc[q + 4] += weight;
        }
    }
    for (let i = 0; i < N; i++) {
      const q = i * 5,
        l = i * 4,
        fill = Math.max(0, 1 - acc[q + 4]) * (1 - 0.88 * Math.sin(Math.PI * t)),
        A = fill * (1 - t) * a[l + 3],
        B = fill * t * b[l + 3],
        alpha = acc[q + 3] + A + B;
      for (let c = 0; c < 3; c++)
        out[l + c] = alpha
          ? (acc[q + c] + a[l + c] * A + b[l + c] * B) / alpha
          : 0;
      out[l + 3] = alpha / (acc[q + 4] + fill);
    }
    return out.slice();
  };
}
