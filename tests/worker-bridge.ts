import { parentPort } from "node:worker_threads";
const port = parentPort!;
const scope = {
  onmessage: undefined as undefined | ((event: { data: unknown }) => void),
  postMessage: (result: unknown, options: { transfer: ArrayBuffer[] }) =>
    port.postMessage(result, options.transfer),
};
Object.assign(globalThis, { self: scope });
await import("../apps/studio/app/preview.worker.ts");
port.on("message", (data) => scope.onmessage!({ data }));
