# STEP3303–3312 — Owner Preview Network Recovery and Bounded Install
Date: 14 December 2026

## Finding
The prior Owner Preview bootstrap used an unbounded `npm ping` and `npm ci` network path. In the current execution environment, npm cache verification showed 0 cached content entries, and an offline `npm ci` attempt failed with `ENOTCACHED` for a locked package tarball. Therefore an offline install is not possible from this environment without the exact locked package tarballs.

## Changes
- Bound the registry reachability check to a 20-second request timeout with no retries.
- Make the bootstrap stop before dependency installation when the registry cannot be reached, with explicit internet/DNS/proxy/firewall/system-clock troubleshooting guidance.
- Bound package installation requests to 60 seconds with two retries while retaining `npm ci` and the committed lockfile.
- Make dependency-install failure explicit and confirm that build/migrations do not proceed after a failed install.
- Updated the Windows Owner Preview manual with network recovery steps and an explicit warning not to replace the lockfile or use unpinned packages as an offline workaround.
- Added repeatable regression checks and registered them in `validate:consolidated`.

## Verification
- STEP3303–3312 network recovery checks: 10/10 PASS.
- STEP3293–3302 toolchain checks: 10/10 PASS.
- STEP3283–3292 mode-selector checks: 10/10 PASS.
- STEP3273–3282 PostgreSQL pool-boundary checks: 6/6 PASS.
- STEP3263–3272 runtime database-identity checks: 8/8 PASS.
- STEP3253–3262 API route-boundary checks: 4/4 PASS.
- STEP3243–3252 TEST-default and LIVE-lock checks: 10/10 PASS.
- STEP3213–3222 database preflight checks: 11/11 PASS.
- Total focused source-level checks across these batches: 69/69 PASS.
- `package.json` JSON parse: PASS.
- `npm cache verify`: completed; 0 cached content entries.
- `npm ci --ignore-scripts --no-audit --no-fund --offline`: BLOCKED with `ENOTCACHED`; no locked tarball available in cache.

## Limitations / release decision
The network change is statically tested; Windows PowerShell execution is not available in this environment. Dependency installation, Next.js production build, real PostgreSQL connectivity/migrations, Windows launcher execution, browser login, business workflow reconciliation, PDF/printing, mobile UAT, and backup/restore rehearsal remain NOT VERIFIED. Phase 1 Owner Preview remains IN PROGRESS and is not approved for LIVE business use. Do not begin Phase 2 before the actual Owner Preview is built, run, and reviewed by the owner.
