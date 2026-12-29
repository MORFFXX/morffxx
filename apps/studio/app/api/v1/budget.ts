// Reserve before consuming request bodies. Limits apply to this server process.
const limits = { render: 1, decode: 4, metadata: 4, diagnostic: 1 };
const active = { render: 0, decode: 0, metadata: 0, diagnostic: 0 };
let reserved = 0;
export function reserve(action: string, bytes: number) {
  const kind =
    action === "video" || action === "frame"
      ? "render"
      : action === "normalize"
        ? "decode"
        : action === "doctor"
          ? "diagnostic"
          : "metadata";
  if (active[kind] >= limits[kind] || reserved + bytes > 96_000_000) return;
  active[kind]++;
  reserved += bytes;
  let held = true;
  return () => {
    if (held) {
      active[kind]--;
      reserved -= bytes;
      held = false;
    }
  };
}
export class BodyError extends Error {}
export async function parseBody(req: Request, length: number) {
  const reader = req.body?.getReader();
  if (!reader) throw new BodyError("Missing JSON body");
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(30_000)]);
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    let offset = 0;
    const bytes = new Uint8Array(length);
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      if (offset + value.byteLength > length) {
        cancel();
        throw new BodyError("Body exceeds declared length");
      }
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    if (offset !== length) throw new BodyError("Incomplete JSON body");
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
