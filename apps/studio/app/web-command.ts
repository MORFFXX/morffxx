import { readMaster, serialize, type Project } from "@morffxx/sdk";
import { plan, type Command } from "@morffxx/sdk/commands";
export type RequestAction = (
  route: string,
  data: unknown,
  signal?: AbortSignal,
) => Promise<Response>;
export async function executeWebCommand(
  command: Command,
  master: unknown,
  {
    operation,
    t,
    images,
    name,
    signal,
    request,
  }: {
    operation?: unknown;
    t?: number;
    images?: Project["images"];
    name: string;
    signal: AbortSignal;
    request: RequestAction;
  },
) {
  signal.throwIfAborted();
  const action = plan(command, master, {
    operation,
    t,
    images,
  });
  let text: string | undefined, blob: Blob;
  const kind = action.kind === "doctor" ? "json" : action.kind;
  if (action.kind === "doctor") {
    const data = await (await request("doctor", {}, signal)).json();
    text = JSON.stringify(data, null, 2);
    blob = new Blob([text], { type: "application/json" });
  } else if ("text" in action) {
    text =
      action.kind === "morffxx"
        ? serialize(readMaster(JSON.parse(action.text)), false)
        : action.text;
    blob = new Blob([action.text], {
      type: action.kind === "txt" ? "text/plain" : "application/json",
    });
  } else {
    const response = await request(
      action.kind === "png" ? "frame" : "video",
      { project: action.project, t: action.t },
      signal,
    );
    blob = await response.blob();
  }
  signal.throwIfAborted();
  const stem =
    name
      .trim()
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
      .replace(/\.(png|mp4|morffxx|txt|json)$/i, "")
      .replace(/[. ]+$/, "") || "morffxx";
  return { name: stem + "." + kind, kind, text, blob };
}
