# Decisions

Use one .morffxx master with optional embedded images. The SDK is authoritative. All writers share the same fields and validate before accepting changes. Existing .morffxx-preset files are input only. JSON views omit images by default.

Preserve the original Mirror + Vortex graph when loading old files. New Gravity well instances use Direct + Whirlpool. Saved graphs store their actual nodes so changing a built-in preset cannot silently replace a user's saved configuration.

Use an inverse pass for a single active direct Whirlpool. Composed graphs continue to participate in the general forward particle pipeline. The WebGPU preview checks its first intermediate result per graph against the CPU and falls back on failure. Export stays on CPU for reproducibility.

Migrate incrementally to Rust. Use the v1 integer-rate timeline with at least two frames. Preserve the SDK seed mix with wrapping u32 arithmetic, and stable weighted RGB ranking in raster order. Keep Rust mappings experimental until production workloads have been measured. The canonical study overrides the built-in Golden bloom mapping to Luminance without altering existing users' Direct graphs.

Distribution should maximize relevant directory presence after public release readiness. Verify current submission requirements for every site, avoid stale or irrelevant catalogs and paid placements without approval. Package registries are distribution channels and require a reviewed artifact and explicit publish authorization.

Permanent interface parity rule: every new creative capability in morffxx Core must be discoverable, configurable, reproducible and executable through every compatible interface. Core owns behavior. Interfaces adapt to shared versioned definitions and commands. Each capability change includes parity tests and a documented compatibility matrix entry. If an environment cannot execute a capability, report that explicitly and preserve portable project data. A single active-session prompt does not provide unattended execution across session boundaries. See AGENTS.md.
