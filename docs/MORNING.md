# Morning launch review · preliminary

**Public launch is on hold.** No publication, release or deployment is authorized. A command-line and SDK preview is the first candidate for local review.

In a fresh local copy, use Node 24 and FFmpeg with libx264 and ffprobe.

```sh
npm ci --workspace @morffxx/sdk --include-workspace-root=false
npm run smoke
```

This scoped install omits Next.js and React. Smoke creates a new out/smoke-* folder with an embedded .morffxx project, a lossless midpoint, a two-second MP4 and verification.json. The demo uses original fixtures. Review docs/OVERNIGHT.md and out/overnight.md for recovery. A full npm ci is needed to run all development checks.

## Remaining gates

- Next.js 16.1.6 is in [Vercel's May security advisory](https://vercel.com/changelog/next-js-may-2026-security-release) range. Keep the web service off public networks. Upgrade to a currently patched, compatible version, regenerate the lock, audit dependencies and rerun tests before exposing Studio.
- Verify interactive Studio and /cli workflows on a machine with loopback access and Chrome. Exercise GPU parity and device loss. Compile the desktop project and verify file exchange and export.
- Verify a clean source checkout on supported platforms, review third-party notices, source provenance, FFmpeg licensing, setup and repository contents. This local workspace lacks Git metadata.
- Get explicit publication approval. Do not include .recovery, out, caches, dependencies, credentials or personal images.
