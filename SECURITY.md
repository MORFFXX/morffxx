# Security

Run only on loopback with trusted local users and media. Do not expose this development server to a network. API host and origin checks supplement loopback binding. They do not authenticate local processes. Image parsers, native binaries and local browser software must be trusted and updated. Review dependencies before release. This build has no sandbox for codecs or guarantee against resource exhaustion.

Project assets are sent to the local service and embedded in saved projects. Share a preset to omit images. Avoid credentials and private data in reports. Report issues privately to maintainers with versions and sanitized reproduction steps.

## Web release hold

The locked Next.js 16.1.6 falls within the affected range in [Vercel's May 2026 security release](https://vercel.com/changelog/next-js-may-2026-security-release). Do not expose this build. The scoped CLI install in docs/MORNING.md avoids installing the web framework. Loopback restrictions and service budgets do not replace upgrading and auditing the framework.
