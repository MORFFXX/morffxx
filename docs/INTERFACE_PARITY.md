# Interface parity

Run `npm run test:core` and `npm run test:parity` after npm ci with Node 24, Rust 1.88 or newer, rustfmt, Clippy, FFmpeg and ffprobe. Inspect out/parity-*/report.json, small.morffxx, PNGs and golden.mp4. The bridge column covers the Next.js command adapter in process. No live HTTP or GUI check is implied.

| Feature | Core | Desktop | Web Local | Web Native Bridge | CLI | API | MCP | Test Coverage | Known Limitations |
|---|---|---|---|---|---|---|---|---|---|
| v1 master | TS | Unverified | TS parser | Command | Verified | Handler | Missing | Validate full study, edit, serialize and reopen | Rust schema pending |
| Frame sampling | Rust + TS | Rust unverified in GUI | TS | TS | TS | TS | Missing | 150 exact positions | Integer fps |
| Luminance and seeded permutation | Rust + TS | Via API | TS worker | TS | TS | TS | Missing | 57,600 indices per map | Rust test boundary only |
| Lossless PNG | TS | Unverified | Worker preview | Command | Verified | Handler | Missing | Byte comparison at 0, 0.5 and 1 plus normalized endpoint bytes | 320×180 |
| H.264 | TS + FFmpeg | Unverified | Missing | Command | Integration | Handler | Missing | 150-frame reduced study through Web command | Requires local encoder |

Open examples/golden-bloom.morffxx with Open in Studio or Open master in Desktop. Check the Luminance mapping, seed 161803 and Bloom → Vortex order. Scrub both endpoints, change Bloom strength, save a copy and reopen it in the other editor. Verify a PNG and MP4 export. Live checks remain pending. WebGPU, native GPU, WASM and MCP parity are outside this report.

## Required rule for new capabilities

Every creative capability implemented in morffxx Core must be discoverable, configurable, reproducible and executable through every compatible interface. Implement the behavior once in Core, expose its versioned metadata through the shared contract, and adapt compatible interfaces. For each capability, test identical project interpretation, parameter values, seeds and output semantics across the compatible interfaces. Explicitly identify interfaces that lack a required backend. Update this matrix with test evidence in the same change. This is a completion criterion, not a future aspiration.

## Additional v1 checks

| Feature | Core | Desktop | Web Local | Web Native Bridge | CLI | API | MCP | Test Coverage | Known Limitations |
|---|---|---|---|---|---|---|---|---|---|
| Direct, Mirror, Radial | Rust + TS | Via API, unverified | TS | TS | TS | TS | Missing | Exact 57,600 indices per mapping at 320×180, Rust odd/even involutions | Rust fixture only, no backend switch |

All five existing mappings now have exact array comparisons. The cross-interface PNG study still uses Luminance. The known-horizon mask is a synthetic test experiment only. The browser budget is a local utility outside the render contract. No project fields changed.

The static credit calculator estimates pack prices only. It is separate from Studio’s manual totals. AI segmentation, mask-driven custom nodes, prepaid accounts and purchases remain proposals across all interfaces.

Release verification reuses CPU parity and isolated headless smoke. The policy changes introduce no new creative behavior. Automated checks still exclude interactive Desktop, live Web, physical GPU, WASM and MCP.

The solo review command runs the existing shared parity gate before pushing. No new render capability or platform coverage is implied.
