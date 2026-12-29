# Development status · 2026-12-28

Milestone 1 remains In progress. Read AGENTS.md, MASTER_SPECIFICATION.md and TASKS.md first. This workspace has no .git directory. No publication or deployment occurred.

## Verified

Node 24.23.0 on macOS x64 with FFmpeg and ffprobe 8.1.2. The prior clean offline npm install remains in use. npm run typecheck, lint, build, test:visual, test:integration and npm test passed. The suite now has 30 passing tests. cargo fmt --check passed.

The new .morffxx master preserves the complete graph, seed, timing, dimensions and format with optional images. Legacy imports, nested edits, contract metadata and API handlers were exercised directly. The CLI saved and reopened a project, stripped the assets, reapplied the pair and reproduced the same PNG bytes. SDK and API frame bytes matched. CLI edit and inspect were exercised. The API video handler produced 48 frames at 480×270, 24 fps, H.264 yuv420p over two seconds. ffprobe confirmed metadata and FFmpeg decoded all frames. Inspected the contact sheet and decoded midpoint. See VISUAL_QUALITY.md and PERFORMANCE.md.

The worker entry point ran in Node worker_threads. Tests cover coalescing, seed changes, CPU recovery from simulated GPU mismatch/device loss, mapping validation and inverse reconstruction. This does not verify hardware or browser execution.

## Web command parity

The /cli Next.js workspace and Studio share apps/studio/app/workspace.tsx. packages/sdk/commands.ts plans the same 12 operations for the terminal and browser. The production HTML contains all 12 options plus the desktop rail, preview canvas, node graph and timeline. Tests exercised executeWebCommand with local Next.js route handlers and compared metadata, diagnostics, master files and PNG results against the CLI. FFmpeg fully decoded the web render and the midpoint was inspected. The integration test checks the registry so a new command needs coverage.

## Implemented and blocked checks

Next.js Studio and the egui client expose Preset JSON, project and preset saving and common settings. The desktop source uses the local API for validation, edits, frames and background file export. Its other requests remain synchronous. The preview worker includes optional WebGPU Mirror and direct Whirlpool passes. CPU is the production backend.

npm run dev again failed to bind 127.0.0.1:3000 with EPERM. The Playwright attempt ended when Chrome aborted with SIGABRT. No interactive browser or live HTTP verification. Cargo lacks cached eframe and base64 dependencies, so desktop compilation and interoperability remain unverified. The Rust source was formatted only.

## Remaining scope

Two images, ordered graph with control tree, integer rates, contain normalization and PNG or H.264 export. No freeform socket DAG, GPU production renderer, durable jobs, sequences, plugin loader, MCP, cloud or community features. Service limits remain per process. Keep it on loopback. Priorities are in TASKS.md.

## Overnight preparation

The initial checkpoint passed the full local automated suite and a separate restore passed npm ci --offline and the 28 tests present at that checkpoint. npm run check records logs under .recovery and promotes passing only if the source matches. Two further request-limit tests bring the suite to 30. A clean temporary workspace installed just @morffxx/sdk and its dependencies without Next.js. npm run smoke produced matching CLI and SDK PNGs and a decoded 48-frame 480×270 MP4. Manual abort after FFmpeg startup left no scratch output. The web release is on hold for the dependency update documented in SECURITY.md. See docs/OVERNIGHT.md for the handoff and docs/MORNING.md for the launch review.

## Cross-interface study · December 28

The Rust workspace builds separately from Desktop. Two core tests and strict Clippy passed. npm run test:parity passed with exact 320×180 mappings, seed, frame positions, SDK/CLI/Web command PNGs via the API handler and normalized endpoints. The embedded 1920×1080 project validates. The reduced API clip probed as H.264, 150 frames at 30 fps for five seconds. Reviewed a decoded strip showing a central particle ring and teal-to-orange transition. The reduced test preserves duration and frame count.

Studio and offline encoding use the shared TS frameProgress helper. Desktop uses the Rust timeline for frame-indexed seeking. Desktop compilation is blocked by the missing offline base64 crate. The production server launch failed with EPERM on loopback. Browser, native GUI, WASM and GPU verification remain open. See INTERFACE_PARITY.md and out/overnight.md for evidence and checkpoint identifiers. Recovery now includes crates and root Cargo files.

## Discovery and listings

The release roadmap now includes a broad, relevant directory and registry listing goal. No external submission or package publication has occurred. Current online candidates need public repository and release readiness. Maintain this as a release task, not a claim of current availability.

## Later local verification · December 28

Checkpoint 2026-12-29T07-51-18-127Z_0379d6b2 passed doctor, typecheck, lint, 35 JS tests, three Rust tests, fmt, strict Clippy, five mapping comparisons, integration, visuals and production build. Smoke passed. The sample PNGs regenerated byte-for-byte and match the embedded images. The contact sheet and demo movie match the freshly generated files. The decoded 320×180 study shows a grainy particle ring between teal and orange landscapes. FFmpeg decoded the existing 1920×1080 file again, 150 frames at 30 fps. No new full-size export claimed.

The original folder contains a nested Git clone with cached main ce19c0e. The SSH origin is configured. GitHub and npm DNS failed. Studio startup returned EPERM on loopback, playwright-core was unavailable and offline Desktop resolution lacks base64. The browser budget passed arithmetic tests and appears in compiled HTML. Interactive persistence, hosted Actions, GPU, MCP, WASM, commercial billing and production hosting remain unverified. Earlier counts are historical.

The static showcase now presents a proposed $3,000 hosting target and four interactive pack estimates. The site test executes the inline calculator with simulated controls and checks the budget math. No vendor quote, live funding progress, payment handling or AI execution is implied.

## December 29 · repository controls

The nested Git clone now resolves its own SDK from a local copy of existing dependencies. Its typecheck and CLI/SDK H.264 smoke passed. Local tests cover rejected version labels and direct main pushes. Workflows parsed as YAML. GitHub DNS remained unavailable, so branch protections, remote history, hosted CI, release audits and draft creation are unverified. No deployment or live release occurred.

## Solo workflow · December 29

The clone now records origin/review/studio-0.1.0 at 9b9a016. The latest live state could not be fetched through this shell. The solo commands have simulated tests for rejected targets, dirty trees, failed checks, changing references and explicit commit-only pushes. A local Git dry run accepted the commit refspec. The server ruleset is an import template. Live PR creation, Actions, auto-merge and protected branch enforcement still need GitHub access.
