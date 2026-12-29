"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { executeWebCommand, type RequestAction } from "./web-command.ts";
import { readMaster, type Master, type Project } from "@morffxx/sdk";
import {
  commands,
  needsFile,
  mediaCommand,
  type Command,
} from "@morffxx/sdk/commands";

type Props = {
  project: Project;
  ready: boolean;
  selected: string[];
  progress: number;
  blocked: boolean;
  pause: () => void;
  request: RequestAction;
};
type Output = {
  title: string;
  name: string;
  url: string;
  text?: string;
  kind: string;
};
const titles: Record<Command, string> = {
  init: "Create project",
  preview: "Render frame",
  render: "Render video",
  export: "Export saved format",
  preset: "Save preset",
  inspect: "Inspect settings",
  validate: "Validate master",
  edit: "Edit nodes",
  nodes: "List nodes",
  presets: "List presets",
  contract: "Show schema",
  doctor: "Check codecs",
};
export default function Commands({
  project,
  ready,
  selected,
  progress,
  blocked,
  pause,
  request,
}: Props) {
  const [command, choose] = useState<Command>("preview");
  const [source, pick] = useState<File>();
  const [external, setExternal] = useState<Master>();
  const [fileError, failFile] = useState("");
  const [targets, setTargets] = useState<string[]>([]);
  const [replace, rebind] = useState(false);
  const [operation, write] = useState<string>();
  const [time, seek] = useState("0.5");
  const [name, rename] = useState("morffxx");
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  const [result, show] = useState<Output>();
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const file = needsFile(command);
  const canBind = mediaCommand(command) || command === "init";
  const needsPair = file && (!source || (canBind && replace));
  const active = source ? external : project;
  const invalid =
    file &&
    (!active ||
      (needsPair && !ready) ||
      (canBind && !active.images && !replace));
  useEffect(() => {
    if (!source) return;
    let current = true;
    async function loadFile(f: File) {
      if (f.size > 33000000) throw Error("File exceeds 33 MB");
      const data = readMaster(JSON.parse(await f.text()));
      if (current) {
        setExternal(data);
        setTargets(data.graph.nodes.slice(0, 1).map((node) => node.id));
      }
    }
    loadFile(source).catch((e) => {
      if (current)
        failFile(e instanceof Error ? e.message : "Unable to open master");
    });
    return () => {
      current = false;
    };
  }, [source]);
  function load(next?: File) {
    pick(next);
    setExternal(undefined);
    failFile("");
    rebind(false);
    warn("");
    write(undefined);
    setTargets([]);
    if (input.current) input.current.value = "";
  }
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!result) return;
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(result.url);
  }, [result]);
  function template(group: boolean) {
    const ids = source
      ? targets
      : selected.length
        ? selected
        : project.graph.nodes.slice(0, 1).map((n) => n.id);
    return JSON.stringify(
      group ? { ids, newGroup: "motion" } : { ids, patch: { strength: 0.75 } },
      null,
      2,
    );
  }
  async function run() {
    if (busy || blocked || invalid) return;
    pause();
    warn("");
    lock(true);
    const abort = new AbortController();
    controller.current = abort;
    try {
      const output = await executeWebCommand(command, active, {
        request,
        signal: abort.signal,
        name,
        operation:
          command === "edit"
            ? JSON.parse(operation ?? template(false))
            : undefined,
        t: time.trim() ? Number(time) : NaN,
        images: source && replace && canBind ? project.images : undefined,
      });
      show({
        name: output.name,
        title: titles[command],
        url: URL.createObjectURL(output.blob),
        kind: output.kind,
        text: output.text,
      });
    } catch (e) {
      if (!abort.signal.aborted) {
        if (e instanceof Error && "issues" in e) {
          const issue = (
            e.issues as { path: (string | number)[]; message: string }[]
          )[0];
          warn(
            [issue.path.join("."), issue.message].filter(Boolean).join(" — "),
          );
        } else warn(e instanceof Error ? e.message : "Command failed");
      }
    } finally {
      lock(false);
      controller.current = null;
    }
  }
  return (
    <div className="command-panel">
      <h3>Command</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <fieldset disabled={busy || blocked}>
          <select
            aria-label="Command"
            value={command}
            onChange={(e) => {
              choose(e.target.value as Command);
              warn("");
            }}
          >
            {(Object.keys(commands) as Command[]).map((key) => (
              <option key={key} value={key}>
                {key} · {titles[key]}
              </option>
            ))}
          </select>
          <p>{commands[command]}</p>
          <div hidden={!file}>
            <h3>Input master</h3>
            <div className="master-choices">
              <button
                type="button"
                className={!source ? "on" : ""}
                onClick={() => {
                  load();
                }}
              >
                Workspace
              </button>
              <label className={"btn " + (source ? "on" : "")}>
                Choose file
                <input
                  hidden
                  ref={input}
                  type="file"
                  accept=".morffxx,.morffxx-preset,application/json"
                  aria-label="Command input"
                  onChange={(e) => {
                    const next = e.target.files?.[0];
                    if (next) load(next);
                  }}
                />
              </label>
            </div>
            {source && <p>{source.name}</p>}
            {fileError && <p role="alert">{fileError}</p>}
            {source && !fileError && !external && <p>Reading master…</p>}
            {external && !external.images && canBind && !replace && (
              <p>
                This preset needs an image pair. Enable workspace images to
                continue.
              </p>
            )}
            {!source && canBind && (
              <p>
                Choose images and a preset under Project. Adjust the seed under
                Inspector.
              </p>
            )}
            {source && canBind && (
              <label>
                Use workspace images
                <input
                  type="checkbox"
                  checked={replace}
                  onChange={(e) => rebind(e.target.checked)}
                />
              </label>
            )}
            {active && (
              <p>
                {active.width} × {active.height} · {active.fps} fps ·{" "}
                {active.duration} s · {active.outputFormat ?? "MP4"}
              </p>
            )}
          </div>
          {(command === "preview" ||
            (command === "export" && active?.outputFormat === "PNG")) && (
            <>
              <label>
                PNG progress
                <input
                  type="number"
                  step="any"
                  min={0}
                  max={1}
                  value={time}
                  required
                  onChange={(e) => seek(e.target.value)}
                />
              </label>
              <button type="button" onClick={() => seek(String(progress))}>
                Use playhead · {(100 * progress).toFixed(1)}%
              </button>
            </>
          )}
          {command === "edit" && (
            <>
              {external && (
                <>
                  <h3>File nodes</h3>
                  <div className="file-nodes">
                    {external.graph.nodes.map((node) => (
                      <label key={node.id}>
                        <input
                          type="checkbox"
                          checked={targets.includes(node.id)}
                          onChange={(e) => {
                            setTargets(
                              e.target.checked
                                ? [...targets, node.id]
                                : targets.filter((id) => id !== node.id),
                            );
                            write(undefined);
                          }}
                        />
                        {node.type} · {node.id}
                      </label>
                    ))}
                  </div>
                </>
              )}
              <h3>Operation</h3>
              <div className="master-choices">
                <button type="button" onClick={() => write(template(false))}>
                  Patch
                </button>
                <button type="button" onClick={() => write(template(true))}>
                  Group
                </button>
              </div>
              <textarea
                required
                spellCheck={false}
                aria-label="Operation JSON"
                value={operation ?? template(false)}
                onChange={(e) => write(e.target.value)}
              />
              <p>
                {source
                  ? "Select file nodes before editing the operation."
                  : "Select nodes, then choose Patch or Group to fill in their IDs."}{" "}
                The result is a separate file.
              </p>
            </>
          )}
          <label className="file-stem">
            Output name
            <input
              value={name}
              maxLength={120}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
        </fieldset>
        {busy ? (
          <button type="button" onClick={() => controller.current?.abort()}>
            Cancel {command}
          </button>
        ) : (
          <button className="run-command" disabled={blocked || invalid}>
            Run {command} ↗
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
      {result &&
        createPortal(
          <dialog
            aria-label="Command result"
            ref={dialog}
            className="command-result"
            onClose={() => show(undefined)}
          >
            <>
              <h2>{result.title}</h2>
              {result.kind === "morffxx" && (
                <p>Settings preview · Image bytes are hidden.</p>
              )}
              {result.kind === "png" ? (
                <img src={result.url} alt="Full-resolution rendered frame" />
              ) : result.kind === "mp4" ? (
                <video src={result.url} controls playsInline />
              ) : (
                <pre tabIndex={0}>{result.text}</pre>
              )}
              <nav>
                <button onClick={() => dialog.current?.close()}>Close</button>
                <a
                  className="btn export"
                  download={result.name}
                  href={result.url}
                >
                  Download {result.name}
                </a>
              </nav>
            </>
          </dialog>,
          document.body,
        )}
    </div>
  );
}
