import { compile, renderer, correspondence, type Graph } from "@morffxx/sdk";
import { createWhirlpool, mirror } from "./gpu.ts";
export type Input = { w: number; h: number; buffers: Uint8Array[] };
export type Job = { graph: Graph; t: number };
export type Result = {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  backend: string;
};
export function preview(
  { w, h, buffers: [a, b] }: Input,
  accelerate = createWhirlpool,
) {
  let render: ReturnType<typeof renderer>,
    node: ReturnType<typeof compile>[number] | undefined;
  let gpu: Awaited<ReturnType<typeof createWhirlpool>>,
    attempted = false,
    verified = false;
  let previous = "",
    mapKey = "",
    map: Uint32Array | undefined,
    backend = "CPU reference";
  return async ({ graph: g, t }: Job): Promise<Result> => {
    const key = JSON.stringify(g);
    if (key !== previous) {
      const nodes = compile(g);
      node =
        g.mapping === "Direct" &&
        nodes.length === 1 &&
        nodes[0].type === "Whirlpool"
          ? nodes[0]
          : undefined;
      const assignment =
        g.mapping + (g.mapping === "Permutation" ? g.seed : "");
      if (assignment !== mapKey) {
        backend = "CPU reference";
        map = undefined;
        if (g.mapping === "Mirror") {
          map = await mirror(w, h).catch(() => undefined);
          if (map) backend = "WebGPU map + CPU";
        }
        if (!map && g.mapping !== "Direct") map = correspondence(g, w, h, a, b);
        mapKey = assignment;
      }
      render = renderer(g, w, h, a, b, map);
      previous = key;
      verified = false;
    }
    if (node && t > 0 && t < 1) {
      try {
        if (!attempted) {
          attempted = true;
          gpu = await accelerate(w, h, a, b);
        }
        if (gpu) {
          const pixels = await gpu.draw(
            t,
            g.seed,
            g.delay,
            node.strength,
            node.rate,
          );
          if (!verified) {
            const expected = render(t);
            if (
              pixels.length !== expected.length ||
              pixels.some((v, i) => Math.abs(v - expected[i]) > 2)
            )
              throw Error("GPU verification failed");
            verified = true;
          }
          return { pixels, backend: "WebGPU · Whirlpool" };
        }
      } catch {
        gpu?.dispose();
        gpu = undefined;
        backend = "CPU · GPU fallback";
      }
    }
    return { pixels: render(t), backend };
  };
}

// Allow one active job and replace queued scrub positions with the latest.
export function scheduler(
  send: (job: Job) => void,
  paint: (result: Result) => void,
) {
  let active: Job | undefined, pending: Job | undefined;
  function submit(job: Job) {
    if (active) pending = job;
    else {
      active = job;
      send(job);
    }
  }
  return {
    submit,
    finish(result: Result) {
      if (!pending || pending.graph === active?.graph) paint(result);
      active = undefined;
      if (pending) {
        const next = pending;
        pending = undefined;
        submit(next);
      }
    },
  };
}
