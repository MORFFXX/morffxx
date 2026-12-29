import {
  contract,
  editMaster,
  effects,
  presets,
  readMaster,
  resolveProject,
  serialize,
  type Project,
} from "./index.ts";

// File selection, process execution and output delivery belong to the host.
export const commands = {
  init: "Save a project with both images embedded.",
  preview: "Render a full-resolution PNG at the specified progress.",
  render: "Encode the complete transition as H.264 MP4.",
  export: "Use the master’s PNG or MP4 output setting.",
  preset: "Save settings without the source images.",
  inspect: "Inspect all settings and node IDs without image data.",
  validate: "Check the file structure, graph and parameter limits.",
  edit: "Patch nodes or create a group. Save the result as a new master.",
  nodes: "List the available node types.",
  presets: "Inspect the built-in graphs and their exact settings.",
  contract: "Read the master schema, controls and operation definitions.",
  doctor: "Check local FFmpeg and ffprobe versions.",
} as const;
export type Command = keyof typeof commands;
export const references = ["nodes", "presets", "contract", "doctor"] as const;
export function isCommand(key: string): key is Command {
  return Object.hasOwn(commands, key);
}
export function needsFile(command: Command) {
  return !references.some((x) => x === command);
}
export function mediaCommand(command: Command) {
  return command === "preview" || command === "render" || command === "export";
}
type Plan =
  | { kind: "doctor" }
  | { kind: "txt" | "json" | "morffxx"; text: string }
  | { kind: "png" | "mp4"; project: Project; t: number };
export function plan(
  command: Command,
  input?: unknown,
  options: { images?: Project["images"]; operation?: unknown; t?: number } = {},
): Plan {
  if (command === "doctor") return { kind: "doctor" };
  if (command === "contract" || command === "nodes" || command === "presets") {
    const value =
      command === "nodes"
        ? effects
        : command === "presets"
          ? presets
          : contract();
    return { kind: "json", text: JSON.stringify(value, null, 2) };
  }
  const file = readMaster(input);
  switch (command) {
    case "inspect":
      return { kind: "json", text: serialize(file, false) };
    case "validate":
      return {
        kind: "txt",
        text: file.images ? "Valid project" : "Valid preset",
      };
    case "edit":
      return {
        kind: "morffxx",
        text: serialize(editMaster(file, options.operation)),
      };
    case "preset":
      return { kind: "morffxx", text: serialize(file, false) };
    case "init":
      return {
        kind: "morffxx",
        text: serialize(resolveProject(file, options.images)),
      };
    case "preview":
    case "render":
    case "export": {
      const project = resolveProject(file, options.images);
      const kind =
        command === "preview" ||
        (command === "export" && project.outputFormat === "PNG")
          ? "png"
          : "mp4";
      const t = options.t ?? 0.5;
      if (kind === "png" && (!Number.isFinite(t) || t < 0 || t > 1))
        throw Error("Progress must be between 0 and 1");
      return { kind, project, t };
    }
  }
}
