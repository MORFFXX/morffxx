# Installation

Use Node 24 with npm. macOS users with Homebrew can install ffmpeg using brew install ffmpeg. On Debian or Ubuntu install the ffmpeg package. On Windows install a trusted build with libx264 and put ffmpeg.exe and ffprobe.exe on PATH. FFMPEG and FFPROBE can point to full executable paths. This workstation also has a fallback under ~/pinokio/bin/miniforge/bin.

Run npm ci, npm run doctor and npm run dev at the root. Studio and the API share http://127.0.0.1:3000. The web command workspace uses http://127.0.0.1:3000/cli on the same service. The Rust client needs Cargo and the local server. Run npm run desktop and open a saved .morffxx file. Its first build needs crates.io. Browser and desktop startup still need verification.

The workspace has pnpm configuration and common scripts. npm is the tested installer and owns the lockfile. No credentials or remote service are required at runtime.
