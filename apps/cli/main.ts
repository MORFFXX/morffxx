#!/usr/bin/env node
import { parseArgs } from "node:util";
import { readFile, writeFile } from "node:fs/promises";
import { master, presets, defaults } from "@morffxx/sdk";
import {
  commands,
  isCommand,
  plan,
  needsFile,
  mediaCommand,
} from "@morffxx/sdk/commands";
import { doctor, asImage, video, png } from "@morffxx/sdk/node";
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!isCommand(cmd))
    throw Error("Choose " + Object.keys(commands).join(", "));
  if (!needsFile(cmd)) {
    const result = plan(cmd);
    if (result.kind === "doctor") {
      const tools = await doctor();
      for (const item of tools)
        console.log(item.available ? item.version : item.name + " unavailable");
      if (tools.some((item) => !item.available)) process.exitCode = 1;
    } else if ("text" in result) console.log(result.text);
    return;
  }
  const { values: v } = parseArgs({
    args,
    options: Object.fromEntries(
      "from to resolution duration seed fps preset project output t operation"
        .split(" ")
        .map((x) => [x, { type: "string" as const }]),
    ),
  }) as { values: Record<string, string> };
  const [width, height] = (v.resolution ?? "1280x720").split("x").map(Number);
  const selected = Object.entries(presets).find(
    ([key]) =>
      key.toLowerCase().replaceAll(" ", "-") === (v.preset ?? "golden-bloom"),
  );
  if (!selected) throw Error("Unknown preset");
  if (Boolean(v.from) !== Boolean(v.to))
    throw Error("Supply --from and --to together");
  const file = v.project
    ? JSON.parse(await readFile(v.project, "utf8"))
    : master.parse({
        format: "morffxx",
        version: 1,
        outputFormat: defaults.outputFormat,
        graph: { ...selected[1], seed: Number(v.seed ?? 161803) },
        width,
        height,
        duration: Number(v.duration ?? 3),
        fps: Number(v.fps ?? 24),
      });
  if (["validate", "inspect", "edit"].includes(cmd) && !v.project)
    throw Error("Supply --project");
  if (cmd === "edit" && !v.operation) throw Error("Supply --operation JSON");
  const result = plan(cmd, file, {
    images:
      v.from && (mediaCommand(cmd) || cmd === "init")
        ? [asImage(await readFile(v.from)), asImage(await readFile(v.to))]
        : undefined,
    operation: cmd === "edit" ? JSON.parse(v.operation) : undefined,
    t: Number(v.t ?? 0.5),
  });
  if (result.kind === "doctor") throw Error("Invalid command");
  if ("text" in result && result.kind !== "morffxx")
    return console.log(result.text);
  if (!v.output) throw Error("Supply --output");
  const data =
    "text" in result
      ? result.text
      : result.kind === "png"
        ? await png(result.project, result.t)
        : await video(result.project);
  await writeFile(v.output, data, { flag: "wx" });
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
