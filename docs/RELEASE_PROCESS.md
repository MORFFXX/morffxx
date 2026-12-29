# Release gates

Use semantic versioning. Require clean installs on macOS, Windows and Linux, passing CI, browser and desktop acceptance, GPU parity, accessibility review, current dependency audit, migration tests, licensed examples, reviewed notices, updated status and changelog. Next, React and Zod use MIT. Sharp uses Apache-2.0 and bundled libvips has LGPL obligations. Inspect all platform binaries separately. FFmpeg builds, x264, future models and optional integrations require independent licensing and distribution review. Do not bundle binaries, publish, tag, deploy or push without authorization.

## Automated version and release workflow

The workspace starts at `0.1.0`. Keep the root, `@morffxx/sdk` and `crates/morffxx-core` versions synchronized. Use SemVer: patch for backward-compatible fixes, minor for backward-compatible capability additions, major for incompatible project/node/API changes. Project and node schemas have their own explicit compatibility versions and migrations. A package version increase does not replace a schema migration.

Before tagging, update `CHANGELOG.md`, versions, migration fixtures and documentation. Run `npm run check`, inspect `npm pack --dry-run --workspace @morffxx/sdk`, `cargo package --manifest-path crates/morffxx-core/Cargo.toml --list`, and review `cargo package` output. Confirm no private data, generated artifacts or unlicensed media enter artifacts.

After the repository is connected and branch protections are active, push a reviewed `vX.Y.Z` tag only after all release gates pass. `.github/workflows/release.yml` reruns `npm run check`, checks root/SDK/Core version equality and prepares a draft release with generated notes in a separate write job. It does not publish npm or crates.io packages, build signed desktop installers, deploy websites, or push changes. Those require separate workflows and explicit release approval.

`.github/workflows/weekly-maintenance.yml` runs dependency audits weekly and on manual dispatch. Review audit findings rather than applying automated upgrades blindly. The Rust job installs cargo-audit and scans the root lock independently of npm audit. Desktop remains outside that lock. Network access is required. Hosted runs are pending.

## Candidate controls

The release workflow compares the tagged commit with the fetched main tip, validates versions, audits npm and the root Cargo lock, then reuses the full verification workflow including isolated SDK smoke. The draft job checks the remote tag and main against the event SHA again. Only the draft job requests write access. No workflow publishes a live release or deploys a site.

Before approving a draft, record the exact commit, hosted run URLs, browser and Desktop acceptance for supported builds, known unsupported environments, security review, package inventory, signed artifact checksums and rollback target. Recheck after changes. Withhold publication if any required evidence is missing. The root Rust audit excludes the separate Desktop dependency tree. A local check cannot enforce repository permissions or prevent manual publication by a privileged account.

The solo workflow requires zero outside approvals on source PRs. Review the diff and evidence yourself before merging or opting into GitHub auto-merge. Draft validation and explicit release approval remain independent of source merges.
