# Contributing

Use Node 24 and npm ci. Run npm run format, npm run lint, npm test, npm run test:integration and npm run build. Explain behavior, compatibility, evidence and limitations in each change. Reproduce failures with original fixtures. Preset contributions need distinct declarative graphs, license, provenance, endpoint tests and nine-frame comparisons. Plugin proposals must declare permissions, bounded resource costs and backend parity. Keep executable plugins outside imported data. Contributions should be licensed under Apache-2.0.

## Review policy

Work on a short-lived branch. Run `npm run format:check` and `npm run check`. Fix formatting with `npm run format` and inspect the diff. Include regression coverage, contract and migration implications, and evidence from each affected interface. Review the latest diff yourself. The solo policy requires a pull request with both checks green and zero external approvals. Invite a second reviewer when available. Leave live features disabled until acceptance on the intended platform.

The optional local guard in .github/hooks/pre-push blocks direct pushes to main and rechecks version tags. Enable with `git config --local core.hooksPath .github/hooks` only after reviewing the hook and checking for existing hooks. Remove this setting with `git config --local --unset core.hooksPath`. Server rules are still required.
