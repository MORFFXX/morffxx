# morffxx CLI

## Next.js command workspace

Run npm run dev and open http://127.0.0.1:3000/cli. This opens the left panel on CLI with Golden bloom and the demo sources. The toolbar can switch between Studio and CLI layouts in place. Directly loading a route starts a fresh session. Save a master to keep work across reloads.

- **Project** sets the source and destination (--from and --to) and built-in graph (--preset). **Inspector** sets --seed, mapping and node parameters. The central canvas, timeline and bottom controls set --resolution, --duration, --fps and the output format.
- **CLI** runs a command on Workspace or a separate file (--project). Choose file leaves the active graph untouched. For an asset-free file, check Use workspace images to bind the active pair. This also overrides embedded images when checked. The panel shows the file’s dimensions and timing.
- **Output name** supplies the download name (--output). The browser chooses the local directory. Click Download in the result viewer to save the file. Settings previews omit source image bytes. Cancel stops an in-flight request.

| Commands | Web behavior |
|---|---|
| init, preset | Create a .morffxx download with both images or without images |
| inspect, validate | Show settings or check structure and graph constraints. Validation does not decode images. |
| edit | Select nodes or groups, choose Patch or Group, and adjust the operation JSON (--operation). Download the edited copy and Open it to continue editing. |
| preview | Render PNG at a progress value from 0 to 1 (--t) or copy the playhead |
| render, export | Encode H.264 MP4 or follow the master’s saved output format |
| nodes, presets, contract | Browse and download available node names, built-in graphs or schema metadata |
| doctor | Report FFmpeg and ffprobe versions or availability |

Only the implemented command set is exposed. The web client never accepts shell commands or server filesystem paths. Existing loopback, input and video limits apply.

## Terminal

Use npm run cli -- followed by a command. init writes a portable project, preview writes a PNG and render writes H.264. Supply --from a.jpg --to b.png or --project file.morffxx and a fresh --output path. Existing outputs are protected. Set --resolution 1280x720 --duration 3 --fps 24 --seed 161803 --preset golden-bloom when creating a project. Project values take precedence. Set --t 0.5 for preview progress.

Use validate --project file.morffxx for structural validation. nodes list and presets list print JSON. Preset names use lowercase with hyphens in arguments. doctor prints executable versions. Failures set a nonzero exit status.

## Universal presets

Use contract for field metadata and inspect --project file.morffxx for settings without media. preset strips images. edit applies the same validated node operation as REST and preserves the remaining fields. export honors outputFormat. Explicit preview and render still select PNG and MP4 respectively.

```sh
npm run cli -- edit --project examples/basic/gravity-well.morffxx --operation '{"ids":["a"],"newGroup":"motion"}' --output motion.morffxx
npm run cli -- export --project motion.morffxx --from apps/studio/public/0.png --to apps/studio/public/1.png --output motion.mp4
```
