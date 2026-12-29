# morffxx Studio

A local mathematical image morphing workbench. Import two images, assign pixels, layer motion nodes and render a reproducible transition. The first milestone is in progress. See [verification and limitations](docs/DEVELOPMENT_STATUS.md).

![Six rendered transitions in nine steps](docs/contact-sheet.png)

Rows show Golden bloom, Spiral atlas, Gravity well, Harmonic resonance, Entropy and Chromatic drift. [Watch the rendered Gravity well clip](docs/gravity-well.mp4).

## Solo development

From the Git clone, start a task with `npm run feature -- liquid-motion`. This fetches main and creates a fresh feature branch. Review and commit the intended files, then run `npm run review`. It checks the committed tree, runs the full local suite, rechecks main, pushes just the tested branch and opens GitHub comparison on macOS. Click Create pull request or use the existing PR. No GitHub CLI required. See [one-time GitHub rules](docs/GITHUB_SETUP.md#server-enforcement-checklist).

If main advances, inspect the new commits and merge origin/main into your feature branch before retrying. Finish the initial review branch before starting features from main. For local verification without a push, run `npm run check`.

## Local preview on Node 24

Public web release is on hold pending the [framework security update](SECURITY.md). For a command-line and SDK trial in a fresh copy, install FFmpeg with libx264 and ffprobe, then run

```sh
npm ci --workspace @morffxx/sdk --include-workspace-root=false
npm run smoke
```

The scoped install omits Next.js and React. The smoke test writes a project, PNG, MP4 and verification report into a new folder under out. See [morning readiness](docs/MORNING.md) and [recovery](docs/OVERNIGHT.md).

## Full development workspace

Install FFmpeg with libx264 and ffprobe. From the repository root run

```sh
npm ci
npm run doctor
npm run dev
```

Visit http://127.0.0.1:3000. Use the included artwork or select A and B to replace it. Drop two files together to replace both. Pick a preset, scrub, then change a motion parameter. Shift-click stages to group them. Select a group to change all descendants. Save Project embeds the images. Save Preset omits them. Open accepts either file. PNG exports the current frame. MP4 exports the entire transition. Keep this preview build local.

## CLI workspace in Next.js

Open [the command workspace](http://127.0.0.1:3000/cli) or choose **CLI workspace** in Studio. The left panel switches between Project, Inspector and CLI. Switching layouts from the toolbar keeps your graph, images and playhead.

Choose a command, use the active workspace or pick a separate master, then run it. Review media or JSON before downloading. For a quick test choose **preview**, select **Use playhead** and run the command. See the [command guide](docs/CLI.md).

## One file across interfaces

Open the [Gravity well master](examples/basic/gravity-well.morffxx) in Studio. Both Save Project and Save Preset write **.morffxx**. A preset carries the same graph, groups, seed, timing, dimensions and export format without the images. Preset JSON exposes the settings directly. The CLI, SDK and local API use the same [file contract](docs/PROJECT_FORMAT.md). The desktop implementation still needs a build and live acceptance test.

## Render without Studio

```sh
npm run render:demo
npm run cli -- preview --project out/example.morffxx --t 0.4 --output frame.png
npm run cli -- render --from apps/studio/public/0.png --to apps/studio/public/1.png --preset golden-bloom --resolution 640x360 --duration 2 --fps 24 --seed 161803 --output bloom.mp4
```

The engine interpolates each matched pixel pair, applies a sine-weighted displacement and reconstructs coverage with normalized bilinear splats. [Mathematics](docs/MATHEMATICS.md) · [CLI](docs/CLI.md) · [API](docs/API.md) · [Installation](docs/INSTALLATION.md)

## SDK example inside this workspace

```ts
import { presets, group, edit, renderer } from '@morffxx/sdk'
const graph = group(presets['Golden bloom'], ['a','b'], 'motion')
const softer = edit(graph, ['motion'], { strength: 0.6 })
const a = new Uint8Array(64 * 64 * 4).fill(255)
const b = new Uint8Array(a.length)
const rgba = renderer(softer, 64, 64, a, b)(0.5)
```

Node consumers can import prepare, png and video from @morffxx/sdk/node. [Architecture](ARCHITECTURE.md) · [Plugin direction](docs/PLUGIN_DEVELOPMENT.md) · [Automation](docs/AI_INTEGRATION.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Apache-2.0](LICENSE)

## Golden Bloom study

Open [the embedded two-image study](examples/golden-bloom.morffxx) in Studio or Desktop. It uses luminance ranking, golden-angle attraction and vortex displacement. Render it locally with a fresh output filename.

```sh
npm run cli -- validate --project examples/golden-bloom.morffxx
npm run cli -- render --project examples/golden-bloom.morffxx --output golden.mp4
```

See [interface parity](docs/INTERFACE_PARITY.md) for the Rust toolchain and reduced test renders. The full developer check now requires Cargo, rustfmt and Clippy. CLI rendering remains independent of Rust.

## Contributing and GitHub

The local workspace is a development preview. See [GitHub setup and release gates](docs/GITHUB_SETUP.md) before connecting a local checkout to the public repository. Start with [contributing](CONTRIBUTING.md), [architecture](ARCHITECTURE.md), [node behavior](docs/NODE_SYSTEM.md), [API](docs/API.md), [testing](docs/TESTING.md) and [security](SECURITY.md). Current verification and unsupported areas are listed in [development status](docs/DEVELOPMENT_STATUS.md) and [interface parity](docs/INTERFACE_PARITY.md).

## Preview tools and launch

Studio and /cli include **AI tokens**, a manual browser-local budget with credit and usage totals and a warning at 20% remaining. Entries stay outside projects. No account, provider calls, automatic metering or purchases are connected. Local renders consume zero tokens.

Run `node scripts/site.mjs` to assemble the static showcase in a new out folder. See [SSH, production downloads and VPS staging](docs/LAUNCH.md). The two landscapes are generated by tests/assets.ts. The sample movie and contact sheet reproduce the integration and visual outputs.

The [static showcase](apps/site/index.html) includes a proposed six-month hosting budget and interactive prepaid credit estimates. No payments are enabled. See [launch assumptions](docs/LAUNCH.md).

## Development gate

Use `npm run check` for version consistency, formatting, type and lint checks, automated tests, Core parity, renders, CLI smoke and the production build. See [review policy](CONTRIBUTING.md), [repository rules](docs/GITHUB_SETUP.md) and [release gates](docs/RELEASE_PROCESS.md). Public releases require separate approval.
