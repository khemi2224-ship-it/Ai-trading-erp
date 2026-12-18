# AI TRADING ERP Windows installer scaffold
This directory contains an Electron/NSIS packaging scaffold, preflight checks, and diagnostics.

## Current constraints
This is not a release installer. The ERP production runtime and bundled Node.js executable must be assembled into:
- `erp-runtime/` (standalone Next.js output including server and static assets)
- `node-runtime/node.exe`

Run `npm install` in this directory, then `npm run diagnostics` and `npm run preflight`. Preflight intentionally fails until required artifacts exist. To build the Windows x64 NSIS installer on a suitable Windows environment, use `npm run dist:win:x64`.

Do not include production secrets or .env files in the installer. Database configuration and migration policy must be defined and tested separately before release.