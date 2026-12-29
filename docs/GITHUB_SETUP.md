# GitHub repository completion

This guide prepares the existing local source tree for `git@github.com:MORFFXX/morffxx.git`. It does not initialize, rewrite, push or publish the local checkout.

## 1. Confirm ownership and repository state

In the local project root, check whether Git metadata exists and inspect it before adding a remote:

```sh
git rev-parse --show-toplevel
git status --short --branch
git remote -v
```

If the first command says this is not a repository, stop before `git init`. Compare the existing GitHub default branch and history first. A safe route is to clone the existing repository into a separate directory, then copy or merge the morffxx working tree while excluding `node_modules`, `.next`, `target`, `.recovery`, `out`, generated private media and secrets. Preserve both histories if the remote contains commits. Do not force-push or replace the default branch.

For a confirmed existing local repository, inspect current branches and remote commits before configuring the SSH remote:

```sh
git branch --all
git log --oneline --decorate -10
git remote add origin git@github.com:MORFFXX/morffxx.git
ssh -T git@github.com
git ls-remote origin
```

Skip `remote add` if `origin` already exists. Confirm SSH identifies the intended account and that `ls-remote` returns the expected repository before proposing any push.

## 2. Review what will enter Git

The current working directory previously had no `.git` directory. This was confirmed during local development. Run the commands above again because the repository may since have changed. The `.gitignore` excludes dependencies, build outputs, local render artifacts and recovery snapshots. Keep these exclusions. Inspect staged content carefully and ensure no `.env` files, credentials, personal images, temporary exports or caches are included.

The actual source images currently used by the sample project are bundled as data URLs inside `examples/golden-bloom.morffxx`. Confirm their licensing and suitability for public redistribution before committing that fixture. If the sample cannot be redistributed, replace it with original, licensed procedural art and regenerate the fixture, thumbnail and video from those assets.

## 3. Close release quality gates

Before enabling a public release or publishing packages:

1. Resolve the framework security update in `SECURITY.md` using a currently patched, compatible version. Update the lockfile and rerun CI.
2. Verify live Web and CLI workspace in supported browsers. Verify local API behavior with loopback access.
3. Restore Rust desktop dependencies and compile and run the GUI. Test open, edit, save, frame preview, export and portable master round trips.
4. Test cross-interface node behavior and backward compatibility using old v1 project fixtures. Keep golden outputs for algorithms and endpoints.
5. Inspect package contents, license notices, media rights, dependency licenses, Apache-2.0 headers and third-party codec distribution details.
6. Test a clean checkout using the documented Node and Rust versions and FFmpeg/ffprobe prerequisites.
7. Replace provisional project language with evidence-backed support claims. Keep planned features out of the supported feature list.
8. Review every file changed by CI and the complete diff before merge.

Current known limitations are in `docs/DEVELOPMENT_STATUS.md`, `docs/INTERFACE_PARITY.md` and `docs/MORNING.md`.

## 4. Protect the default branch

In GitHub repository settings, confirm the intended visibility and owners. Enable branch protection or a ruleset on the default branch. Require pull requests, successful verification checks and resolved review conversations. Restrict force pushes and branch deletion. Turn on secret scanning and push protection where available. Keep CI permissions read-only unless a specific publishing workflow is separately approved.

The current workflow in `.github/workflows/test.yml` runs Rust checks, SDK parity, TypeScript tests, build, integration and visual checks. Confirm the workflow completes on GitHub Actions. Add a macOS desktop build job only after the Cargo dependencies resolve and the job can validate a real binary. Do not mark browser or GPU support based only on compilation.

## 5. Make the GitHub landing page useful

The root `README.md` is the landing page. Before announcing it, ensure it has:

- One concise statement of the product and its present preview status.
- A screenshot and short demo generated from the current source.
- A clean-checkout quick start that was run exactly as written.
- Separate setup instructions for full development and SDK/CLI-only use.
- Verified desktop, web, API and CLI status, clearly separated from roadmap targets.
- A canonical project-file example and the node compatibility policy.
- Links to installation, troubleshooting, architecture, rendering, node API, project format, security and contribution guides.
- License, media attribution, security contact and contribution policy.

Keep detailed implementation references under `docs/`. Prefer short, task-based pages, exact examples and explicit environment assumptions. Update README links whenever names or entry points change.

## 6. GitHub community files

Existing `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, `LICENSE`, `ROADMAP.md` and `TASKS.md` form a useful base. Add `.github/ISSUE_TEMPLATE/bug_report.yml`, `feature_request.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, and `SUPPORT.md` before inviting broad contributions. Ask bug reports for OS, app version, backend, project compatibility version, reproduction steps, expected/actual result and a sanitized example project. Never request private source images or secrets. Feature requests should state workflow, expected behavior and cross-interface implications.

## 7. First reviewed push

Once repository history, ownership and the clean-checkout checks are confirmed, create a review branch. Stage explicit paths. Inspect `git diff --cached --check`, `git diff --cached --stat`, and the complete staged diff. Run the complete local verification. Push only the review branch, open a pull request, inspect GitHub Actions and merge through the protected default branch. Never force-push an unknown remote history. Publishing a release, website, registry package or directory listing is a separate action.

## Current local evidence

The prior development session verified 31 JavaScript tests, two dependency-free Rust tests, strict Clippy, TypeScript, lint, parity, integration, visual checks and a production build. The full CLI Golden Bloom export was checked with ffprobe and decoded with FFmpeg. The desktop GUI did not compile in the offline environment because dependencies were unavailable. The browser and live HTTP service could not be exercised in the sandbox. See `docs/DEVELOPMENT_STATUS.md` for exact boundaries.

## Nested clone handoff

The SSH clone was found inside the working folder at morffxx/. Its cached main was a single Apache license commit ce19c0e. The parent license differs by one leading blank line, so preserve the clone license. GitHub DNS prevented live history verification. Use [the terminal handoff](LAUNCH.md) from the clone. No second initialization or remote configuration is needed.

## Server enforcement checklist

For solo development, open the first PR and wait for both checks to appear. In Settings → Rules → Rulesets → New ruleset → Import a ruleset, select .github/rulesets/solo-main.json. Review the preview before saving. Confirm the target is main, enforcement is active, no bypass is granted, direct and force pushes and deletion are blocked, and both GitHub Actions jobs (checks and headless) are required. Require an up-to-date PR with resolved conversations and zero approvals. If an existing repository or organization policy requires approval, the imported ruleset cannot override it. Review overlapping policies with the owner.

The JSON is a configuration template. Committing it does not activate server enforcement. If importing is unavailable, configure equivalent settings manually. After confirming the checks block merges, optionally enable Allow auto-merge under Settings → General → Pull Requests. Enable it on an individual PR only after reviewing the diff. This merges source when requirements pass. Publication and deployment stay manual.

Protect v* tags separately. Restrict creation to release maintainers and prevent updates and deletion. Limit release permissions and require the evidence in RELEASE_PROCESS.md. Check enforcement with a disposable failing PR before treating it as active. Workflow files and local hooks alone cannot enable these server settings.
