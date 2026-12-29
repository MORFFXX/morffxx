"use client";
import TokenBudget from "./token-budget";
import Commands from "./commands";
import { useState, useEffect, useRef } from "react";
import {
  schema,
  readMaster,
  resolveProject,
  serialize,
  defaults,
  presets,
  frames,
  frameProgress,
  graph,
  stage,
  edit,
  group,
  definitions,
  controls,
  effects,
  matches,
  type Project,
  type Graph,
  type Stage,
} from "@morffxx/sdk";
import { preview, scheduler, type Job, type Result } from "./preview.ts";
const initial: Project = {
  images: ["", ""],
  graph: presets["Gravity well"],
  ...defaults,
};
function encode(file: Blob) {
  return new Promise<string>((ok, fail) => {
    if (file.size > 11999990) return fail(Error("Image exceeds 12 MB"));
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result));
    reader.onerror = fail;
    reader.readAsDataURL(file);
  });
}
function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function request(route: string, data: unknown, signal?: AbortSignal) {
  const result = await fetch("/api/v1/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });
  if (!result.ok) {
    const failure = await result.json().catch(() => null);
    throw Error(failure?.error ?? "Local service error " + result.status);
  }
  return result;
}
function Numeric({
  name,
  value,
  min,
  max,
  step = 1,
  set,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  set: (v: number) => void;
}) {
  return (
    <label>
      {name}
      <input
        key={value}
        type="number"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          if (
            e.target.validity.valid &&
            e.target.value &&
            +e.target.value !== value
          )
            set(+e.target.value);
          else e.target.value = String(value);
        }}
      />
    </label>
  );
}
export default function Workspace({ desktop = false }: { desktop?: boolean }) {
  const [compact, layout] = useState(desktop);
  const [panel, tab] = useState<"project" | "nodes" | "commands">("commands");
  const [p, set] = useState<Project>(() =>
      desktop ? { ...initial, graph: presets["Golden bloom"] } : initial,
    ),
    [ids, select] = useState(["a"]),
    [frame, seek] = useState(35),
    [play, toggle] = useState(false),
    [message, report] = useState(""),
    [busy, lock] = useState(false),
    [buffers, load] = useState<Uint8Array[]>(),
    [backend, setBackend] = useState("Preparing preview"),
    [quality, scale] = useState(480);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, writeDraft] = useState(""),
    [problem, warn] = useState("");
  const format = p.outputFormat ?? "MP4";
  const past = useRef<Graph[]>([]),
    future = useRef<Graph[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null),
    abort = useRef<AbortController | null>(null);
  const g = p.graph,
    n = g.nodes.find((x) => x.id === ids[0]),
    N = frames(p),
    index = Math.min(frame, N - 1),
    t = frameProgress(index, N),
    ratio = Math.min(1, quality / Math.max(p.width, p.height)),
    w = Math.max(1, Math.round(p.width * ratio)),
    h = Math.max(1, Math.round(p.height * ratio));
  const definition = definitions.find((d) => d.type === n?.type);
  const queue = useRef<ReturnType<typeof scheduler> | null>(null);
  function error(e: unknown) {
    report(
      e instanceof Error && "issues" in e
        ? (e.issues as { message: string }[])[0].message
        : e instanceof Error
          ? e.message.slice(0, 120)
          : "Cannot load file",
    );
  }
  function install(next: Project) {
    past.current = [];
    future.current = [];
    toggle(false);
    set(next);
    select(next.graph.nodes.slice(0, 1).map((x) => x.id));
    seek(0);
    report("");
  }
  function applyDraft() {
    try {
      const file = readMaster(JSON.parse(draft), p);
      if (file.images) throw Error("Use Open to load a file with images.");
      install(resolveProject(file, p.images));
      dialog.current?.close();
    } catch (e) {
      if (e instanceof Error && "issues" in e) {
        const issue = (
          e.issues as { path: (string | number)[]; message: string }[]
        )[0];
        warn(issue.path.join(".") + " — " + issue.message);
      } else warn(e instanceof Error ? e.message : "Invalid JSON");
    }
  }
  function history(back: boolean) {
    const target = (back ? past : future).current.pop();
    if (target) {
      (back ? future : past).current.push(g);
      set({ ...p, graph: target });
      select(target.nodes.slice(0, 1).map((x) => x.id));
    }
  }
  function move(direction: number) {
    const nodes = g.nodes.slice(),
      i = nodes.findIndex((x) => x.id === n?.id),
      j = i + direction;
    if (i >= 0 && nodes[j]) {
      [nodes[i], nodes[j]] = [nodes[j], nodes[i]];
      update({ ...g, nodes });
    }
  }
  function update(next: Graph, selection = ids) {
    try {
      const valid = graph.parse(next);
      past.current = [...past.current.slice(-49), g];
      future.current = [];
      set({ ...p, graph: valid });
      select(selection);
      report("");
    } catch (e) {
      error(e);
    }
  }
  function change(patch: Partial<Omit<Stage, "type" | "id">>) {
    try {
      update(edit(g, ids, patch));
    } catch (e) {
      error(e);
    }
  }
  function add(type: Stage["type"], wrap = false) {
    if (compact) tab("nodes");
    try {
      const id = crypto.randomUUID();
      update(
        wrap
          ? group(g, ids, id)
          : { ...g, nodes: [...g.nodes, stage(type, id)] },
        [id],
      );
    } catch (e) {
      error(e);
    }
  }
  async function upload(files: FileList | null, start = 0) {
    if (!files?.length) return;
    try {
      const images: [string, string] = [...p.images];
      for (const [i, f] of Array.from(files)
        .slice(0, 2 - start)
        .entries()) {
        images[start + i] = await encode(f);
        await request("normalize", {
          image: images[start + i],
          width: 2,
          height: 2,
        });
      }
      schema.parse({ ...p, images });
      set((old) => ({ ...old, images }));
      report("");
    } catch (e) {
      error(e);
    }
  }
  useEffect(() => {
    Promise.all(
      [0, 1].map(async (i) =>
        encode(await (await fetch("/" + i + ".png")).blob()),
      ),
    )
      .then(([a, b]) =>
        set((old) => (old.images[0] ? old : { ...old, images: [a, b] })),
      )
      .catch(error);
  }, []);
  useEffect(() => {
    let active = true;
    load(undefined);
    if (p.images[0])
      void (async () => {
        const result = [];
        for (const image of p.images) {
          if (!active) return;
          result.push(
            new Uint8Array(
              await (
                await request("normalize", { image, width: w, height: h })
              ).arrayBuffer(),
            ),
          );
        }
        if (active) load(result);
      })().catch((e) => active && error(e));
    return () => {
      active = false;
    };
  }, [p.images, w, h]);
  const render = buffers && buffers[0].length === w * h * 4;
  useEffect(() => {
    if (!render || !buffers) return;
    let active = true,
      worker: Worker | undefined,
      latest: Job;
    const input = { w, h, buffers };
    const fallback = preview(input, async () => undefined);
    const run = (job: Job) => {
      latest = job;
      if (worker) worker.postMessage(job);
      else
        fallback(job)
          .then((result) => {
            if (active) queue.current?.finish(result);
          })
          .catch(error);
    };
    const paint = ({ pixels, backend }: Result) => {
      canvas.current
        ?.getContext("2d")
        ?.putImageData(new ImageData(pixels, w, h), 0, 0);
      setBackend(worker ? backend : "CPU · main thread");
    };
    queue.current = scheduler(run, paint);
    const recover = () => {
      if (!active || !worker) return;
      worker.terminate();
      worker = undefined;
      if (latest) run(latest);
    };
    try {
      worker = new Worker(new URL("./preview.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        if (active && worker) {
          if (data.error) recover();
          else queue.current?.finish(data);
        }
      };
      worker.onerror = recover;
      worker.postMessage(input);
    } catch {
      recover();
    }
    return () => {
      active = false;
      worker?.terminate();
      queue.current = null;
    };
  }, [buffers, w, h, render]);
  useEffect(() => {
    queue.current?.submit({ graph: g, t });
  }, [g, t, buffers, w, h]);
  useEffect(() => {
    if (!play) return;
    const start = performance.now(),
      first = index;
    let id = 0;
    function tick(now: number) {
      seek((first + Math.floor(((now - start) * p.fps) / 1000)) % N);
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [play, N, p.fps]);
  async function output() {
    if (busy) {
      abort.current?.abort();
      return;
    }
    toggle(false);
    lock(true);
    report("");
    abort.current = new AbortController();
    try {
      const res = await request(
        format === "PNG" ? "frame" : "video",
        { project: p, t },
        abort.current.signal,
      );
      save(await res.blob(), "morffxx." + format.toLowerCase());
    } catch (e) {
      error(e);
    } finally {
      lock(false);
    }
  }
  return (
    <main
      className={compact ? "desktop" : ""}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        upload(e.dataTransfer.files);
      }}
    >
      <header>
        <strong>
          <i>◩</i> morffxx
        </strong>
        <button
          aria-pressed={compact}
          className={compact ? "on" : ""}
          onClick={() => {
            layout(!compact);
            tab("commands");
          }}
        >
          {compact ? "Studio layout" : "CLI workspace"}
        </button>
        <span>
          {compact ? "Commands" : "Studio"} &nbsp; / &nbsp; {p.width} ×{" "}
          {p.height}
        </span>
        <button disabled={!past.current.length} onClick={() => history(true)}>
          Undo
        </button>
        <button
          disabled={!future.current.length}
          onClick={() => history(false)}
        >
          Redo
        </button>
        <label className="btn">
          Open
          <input
            hidden
            type="file"
            accept=".morffxx,.morffxx-preset"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                if (f.size > 33000000) throw Error("Project too large");
                const data = JSON.parse(await f.text()),
                  file = readMaster(data, p),
                  next = resolveProject(file, file.images ?? p.images);
                for (const image of next.images)
                  await request("normalize", { image, width: 2, height: 2 });
                install(next);
              } catch (e) {
                error(e);
              }
            }}
          />
        </label>
        {["Project", "Preset"].map((s, i) => (
          <button
            key={s}
            disabled={!render}
            onClick={() =>
              save(
                new Blob([serialize(p, !i)], { type: "application/json" }),
                i ? "preset.morffxx" : "untitled.morffxx",
              )
            }
          >
            Save {s}
          </button>
        ))}
        <button
          disabled={!render}
          onClick={() => {
            toggle(false);
            warn("");
            writeDraft(serialize(p, false));
            dialog.current?.showModal();
          }}
        >
          Preset JSON
        </button>
        <TokenBudget />
        <dialog ref={dialog} aria-label="Master preset">
          <h2>Master preset</h2>
          <p>
            These settings travel with the .morffxx file. Applying them keeps
            both images and starts a new edit history.
          </p>
          <textarea
            spellCheck={false}
            aria-label="Preset JSON"
            value={draft}
            onChange={(e) => writeDraft(e.target.value)}
          />
          {problem && <p role="alert">{problem}</p>}
          <nav>
            <button onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="export" onClick={applyDraft}>
              Apply settings
            </button>
          </nav>
        </dialog>
        <small>● &nbsp; {render ? backend : "Preparing preview"}</small>
      </header>
      <section>
        <div className={"rail tab-" + panel}>
          {compact && (
            <nav aria-label="Workspace tools">
              {(["project", "nodes", "commands"] as const).map((key) => (
                <button
                  key={key}
                  aria-pressed={panel === key}
                  className={panel === key ? "on" : ""}
                  onClick={() => tab(key)}
                >
                  {key === "project"
                    ? "Project"
                    : key === "nodes"
                      ? "Inspector"
                      : "CLI"}
                </button>
              ))}
            </nav>
          )}
          <div hidden={!compact || panel !== "commands"}>
            <Commands
              project={p}
              ready={p.images.every(Boolean)}
              selected={ids}
              progress={t}
              blocked={busy}
              pause={() => toggle(false)}
              request={request}
            />
          </div>
          <aside className="sources">
            <h3>01 &nbsp; Sources</h3>
            {p.images.map((src, i) => (
              <label className="source" key={i}>
                {src && <img src={src} alt="" />}
                <b>{i ? "B · Destination" : "A · Source"}</b> +
                <input
                  hidden
                  type="file"
                  multiple={!i}
                  accept="image/jpeg,image/png"
                  onChange={(e) => {
                    upload(e.target.files, i);
                    e.target.value = "";
                  }}
                />
              </label>
            ))}
            <button
              onClick={() => set({ ...p, images: [p.images[1], p.images[0]] })}
            >
              ⇅ &nbsp; Swap images
            </button>
            <h3>02 &nbsp; Presets</h3>
            {Object.entries(presets).map(([name, value], i) => (
              <button
                key={name}
                className={
                  "preset " +
                  (JSON.stringify(g) === JSON.stringify(value) ? "on" : "")
                }
                onClick={() => update(value, ["a"])}
              >
                <em>{["✺", "◎", "◉", "∿", "⁙", "≋"][i]}</em>
                {name}
              </button>
            ))}
          </aside>
          <aside className="inspector">
            <h3>03 &nbsp; Inspector</h3>
            <label>
              Mapping
              <select
                value={g.mapping}
                onChange={(e) =>
                  update({ ...g, mapping: e.target.value as Graph["mapping"] })
                }
              >
                {matches.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {(["delay", "strength", "rate"] as const).map((k) => {
              if (k !== "delay" && !n) return null;
              const value = k === "delay" ? g.delay : n![k],
                { min, max, step, label } =
                  k === "delay" ? controls.delay : definition!.parameters[k];
              const adjust = (v: number) =>
                k === "delay" ? update({ ...g, delay: v }) : change({ [k]: v });
              return (
                <div key={k}>
                  {k === "strength" && (
                    <h3>
                      {ids.length > 1 ? ids.length + " selected" : n?.type}
                    </h3>
                  )}
                  <Numeric
                    name={label}
                    {...{ value, min, max, step }}
                    set={adjust}
                  />
                  <input
                    aria-label={label}
                    type="range"
                    {...{ value, min, max }}
                    step={step}
                    onChange={(e) => adjust(+e.target.value)}
                  />
                </div>
              );
            })}
            {n && (
              <>
                <p>{definition?.description}</p>
                <label>
                  Enabled
                  <input
                    type="checkbox"
                    checked={n.enabled}
                    onChange={() => change({ enabled: !n.enabled })}
                  />
                </label>
                <label>
                  Parent
                  <select
                    value={n.parent ?? ""}
                    onChange={(e) => change({ parent: e.target.value || null })}
                  >
                    <option value="">Root</option>
                    {g.nodes.map(
                      (x, i) =>
                        x.type === "Group" &&
                        !ids.includes(x.id) && (
                          <option key={x.id} value={x.id}>
                            Group #{i + 1}
                          </option>
                        ),
                    )}
                  </select>
                </label>
                {ids.length === 1 && (
                  <div style={{ display: "flex", gap: 4 }}>
                    <button
                      disabled={g.nodes[0] === n}
                      onClick={() => move(-1)}
                    >
                      ← Earlier
                    </button>
                    <button
                      disabled={g.nodes.at(-1) === n}
                      onClick={() => move(1)}
                    >
                      Later →
                    </button>
                  </div>
                )}
                <button
                  onClick={() =>
                    update(
                      {
                        ...g,
                        nodes: g.nodes
                          .filter((x) => !ids.includes(x.id))
                          .map((x) =>
                            x.parent && ids.includes(x.parent)
                              ? { ...x, parent: null }
                              : x,
                          ),
                      },
                      [],
                    )
                  }
                >
                  Remove selection
                </button>
              </>
            )}
            <h3>Variation</h3>
            <Numeric
              name="Seed"
              value={g.seed}
              min={0}
              max={4294967295}
              set={(seed) => update({ ...g, seed })}
            />
            <button
              onClick={() =>
                update({
                  ...g,
                  seed: crypto.getRandomValues(new Uint32Array(1))[0],
                })
              }
            >
              ↻ &nbsp; New seed
            </button>
          </aside>
        </div>
        <article>
          <div className="screen">
            <canvas
              ref={canvas}
              width={w}
              height={h}
              style={{ aspectRatio: p.width / p.height }}
            />
            <code>
              {w} × {h} &nbsp; / &nbsp; PREVIEW
            </code>
          </div>
          <nav>
            Motion graph <span>Shift + click to select</span>
            <button
              disabled={!ids.length || !n}
              onClick={() => add("Group", true)}
            >
              Group
            </button>
            <select
              aria-label="Add effect"
              value=""
              onChange={(e) => add(e.target.value as Stage["type"])}
            >
              <option value="" disabled>
                ＋ Add node
              </option>
              {effects.slice(0, -1).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </nav>
          <div className="graph">
            {g.nodes.map((x, i) => (
              <button
                key={x.id}
                className={
                  (ids.includes(x.id) ? "on " : "") + (x.enabled ? "" : "off")
                }
                onClick={(e) => {
                  if (compact) tab("nodes");
                  select(
                    !e.shiftKey
                      ? [x.id]
                      : ids.includes(x.id)
                        ? ids.filter((id) => id !== x.id)
                        : [...ids, x.id],
                  );
                }}
              >
                <small>
                  {String(i + 1).padStart(2, "0")} ·{" "}
                  {x.parent
                    ? "in #" + (g.nodes.findIndex((a) => a.id === x.parent) + 1)
                    : "root"}
                </small>
                {x.type}
                <meter value={x.strength} />
              </button>
            ))}
          </div>
        </article>
      </section>
      <footer>
        {message && (
          <output role="alert" onClick={() => report("")}>
            {message} ×
          </output>
        )}
        <nav>
          <button
            onClick={() => {
              toggle(false);
              seek(Math.max(0, index - 1));
            }}
          >
            ◀
          </button>
          <button onClick={() => toggle(!play)}>
            {play ? "Pause" : "Play"}
          </button>
          <button
            onClick={() => {
              toggle(false);
              seek(Math.min(N - 1, index + 1));
            }}
          >
            ▶
          </button>
          <input
            aria-label="Timeline"
            type="range"
            min={0}
            max={N - 1}
            value={index}
            onChange={(e) => {
              toggle(false);
              seek(+e.target.value);
            }}
          />
          <code>
            {index + 1} / {N} &nbsp; {(index / p.fps).toFixed(2)}s
          </code>
        </nav>
        <nav>
          {(["width", "height", "duration", "fps"] as const).map((k) => (
            <Numeric
              key={k}
              name={k === "duration" ? "Sec" : k}
              value={p[k]}
              min={k === "duration" ? 0.1 : k === "fps" ? 1 : 2}
              max={k === "fps" ? 120 : k === "duration" ? 60 : 4096}
              step={k === "duration" ? 0.1 : 1}
              set={(v) => {
                const next = { ...p, [k]: v };
                if (next.width * next.height <= 8847360) set(next);
                else report("Over pixel budget");
              }}
            />
          ))}
          <button
            title="Rotate output"
            onClick={() => set({ ...p, width: p.height, height: p.width })}
          >
            ↔
          </button>
          <select
            aria-label="Preview"
            value={quality}
            onChange={(e) => scale(+e.target.value)}
          >
            {[240, 480, 960].map((x) => (
              <option key={x} value={x}>
                {x}px preview
              </option>
            ))}
          </select>
          <select
            aria-label="Format"
            value={format}
            onChange={(e) =>
              set({ ...p, outputFormat: e.target.value as "MP4" | "PNG" })
            }
          >
            <option>MP4</option>
            <option>PNG</option>
          </select>
          <button
            className="export"
            disabled={!busy && !render}
            onClick={output}
          >
            {busy ? "Cancel" : "Export ↑"}
          </button>
        </nav>
      </footer>
    </main>
  );
}
