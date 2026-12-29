# The universal .morffxx master

Studio, desktop, CLI, SDK and API share a JSON document. [Example preset](../examples/basic/gravity-well.morffxx) · [Generated schema](morffxx.schema.json).

| Field | Meaning |
|---|---|
| format, version | Literal "morffxx" and integer 1 |
| width, height | Integer pixels from 2 through 4096, total at most 8,847,360 |
| fps, duration | Integer 1–120 and seconds 0.1–60 |
| outputFormat | PNG for a chosen frame or MP4 for the entire transition |
| graph | Version 1, seed, mapping, delay and ordered nodes including nested groups |
| images | Optional pair of JPEG/PNG data URLs, up to 16 million characters each |

Save Project includes images. Save Preset omits them. Every other field has identical semantics. No path references, downloaded code or transient selection, playhead, backend and preview state are serialized. The schema rejects unknown fields and versions. The SDK also checks group validity and pixel limits at runtime. Image decoding and MP4 dimension checks occur separately.

Use readMaster(value) to validate or migrate a parsed document. resolveProject(file, pair) attaches or overrides images. serialize(project, false) emits a reusable preset. serialize(project) retains embedded assets. Never pass untrusted JSON directly to the renderer. Use GET /api/v1/contract or npm run cli -- contract for current node definitions and limits. Run node scripts/openapi.ts after changing the schema.

Older untagged projects load with MP4 as the default. Graph-only .morffxx-preset files inherit the active Studio settings when available, otherwise 1280×720, 24 fps, three seconds, MP4. Re-save as .morffxx for unambiguous cross-interface results.
