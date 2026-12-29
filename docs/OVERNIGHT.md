# Overnight handoff · December 28–29, 2026 · Pacific

The goal is a local open-source preview candidate for morning review. Hard stop 01:12 PST on December 29 (09:12 UTC). Check the clock before each pass. Allow time for checkpointing. No automatic publication, deployment, remote pushes, scheduled extensions or paid services.

## Resume

1. Read AGENTS.md, TASKS.md, docs/DEVELOPMENT_STATUS.md and the newest entry in out/overnight.md. Check date and npm run checkpoints. Preserve user changes. Only one agent should edit at a time. The first session owns work until 22:02 PST. Subsequent time slots start at 22:03, 23:03, 00:03 and 01:03 PST. Finish the current slot before the next. If an earlier pass is still running, check its handoff and avoid concurrent builds or edits.
2. Run npm run checkpoint before a change. Pick one useful, bounded issue from TASKS.md. Fix it with tests. Continue with another issue when time permits. Do not repeatedly retry unavailable hardware or network access. Keep the original master file readable and all CLI operations represented in Next.js.
3. Update status and tasks before npm run check. A successful check promotes the exact sources to passing. If interrupted, inspect .recovery/latest and the corresponding checks.json and logs. Run npm run check again after repairing failures. Record time, checkpoint, tests, limitations and next action in out/overnight.md after each pass. Leave passing intact if a check fails.
4. In the final slot write docs/MORNING.md with a candid go/no-go assessment, exact verification, known blockers, instructions and paths. No release without separate authorization.

## Restore safely

Use npm run recover -- passing for the last fully checked copy, npm run recover -- latest for the last snapshot or pass an explicit checkpoint directory name. The default is latest. Recovery verifies content and executable modes, then creates a fresh directory under out without touching the workspace. Run npm ci there, then npm test. If npm or package.json is unavailable, Node 24 can run node scripts/recovery.mjs restore passing directly.

Checkpoints are local source backups under .recovery. Keep them private. They include root project files, source, docs, tests, CI and examples. They omit .git, local environment secrets, generated output, user media outside source trees, installed dependencies and build caches. Store no credentials in source. Recovery is not an off-machine backup. The automated passing label excludes interactive browser, hardware GPU, Rust, licensing, audit and release approval.

## Automatic source snapshots

The initial watcher was started with npm run watch:source -- 2026-12-29T01:12:00-08:00. While alive it checks every 30 seconds, saves changed sources only and exits at the deadline or below 2 GiB of free space. It never promotes untested snapshots. Inspect .recovery/heartbeat.json and out/watch.log. The watcher is a session process and may stop if the host sleeps or the session is interrupted. If it has stopped, confirm the PID in .recovery/watcher.pid is gone before moving that stale PID file aside and restarting with the same deadline. Skip restarts after cutoff. Always use explicit checkpoints at pass boundaries.

## Morning priorities

The isolated command-line install and smoke test are the current fallback. The Next.js lock predates the May 2026 security release. Keep the networked interface blocked until an audited patch is installed and verified. Do not guess package integrity values or bypass package restrictions. With registry access absent, prioritize reliable local CLI operation, offline recovery, compatibility, trusted codec selection, progressive rendering feedback, and demonstrable end-to-end workflows. Preserve transparent reporting of unavailable hardware checks.

## Optional foreground hourly passes

The earlier deadline and watcher are historical instructions. No persistent computer schedule was established. Local Codex CLI login was detected, with no verified execution connection for an unattended computer. Cloud schedules cannot see this checkout. No new Codex session was launched.

Only after reviewing account usage, start from a dedicated clean clone with dependencies installed and no other writer. Run `node scripts/hourly.mjs 3` for up to three passes, one hour apart, with the Mac awake and connected. The script accepts 1–8, requests workspace-write sandboxing and writes final reports and Git status under out/hourly. Each pass has a 45 minute timeout. Nonzero exit, missed start by over a minute or out/hourly/STOP prevents another pass. Use Ctrl-C to interrupt. Check for active processes before removing a stale out/hourly/active lock. Review edits manually. This is a foreground helper with no scheduled restart. Actual model runs remain untested.
