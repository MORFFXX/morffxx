# Sharing a preset

Use Save Preset in either editor or npm run cli -- preset --project full.morffxx --output shared.morffxx. The [master format](PROJECT_FORMAT.md) keeps output settings and graph values together. Inspect Preset JSON before sharing. Image content is omitted. IDs are retained.

Open the file over a loaded image pair or choose images on desktop. In the CLI specify --project shared.morffxx --from a.jpg --to b.png. In API render calls send project and a separate images array of two data URLs. The original .morffxx-preset extension is supported for imports.
