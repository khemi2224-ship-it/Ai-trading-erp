# STEP3293–3302 — Owner Preview Toolchain Version Gate
Date: 14 December 2026

## Finding and change
The package declares `node >=20.9.0` and `npm >=10.9.0`, but the Windows bootstrap previously checked only Node major version `>=20` and did not enforce the npm minimum. This could let setup proceed on an unsupported toolchain and fail later during dependency installation/build.

Updated `owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1` to stop before installation unless Node.js is at least 20.9.0 and npm is at least 10.9.0. Updated the Windows setup manual with the exact minimum versions. Added a repeatable 10-check regression test and registered it in `validate:consolidated`.

## Verification
- STEP3293–3302 toolchain checks: 10/10 PASS.
- STEP3283–3292 mode selector checks: 10/10 PASS.
- STEP3273–3282 PostgreSQL pool boundary checks: 6/6 PASS.
- STEP3263–3272 runtime server identity checks: 8/8 PASS.
- STEP3253–3262 API route boundary checks: 4/4 PASS.
- STEP3243–3252 Owner Preview TEST default checks: 10/10 PASS.
- STEP3213–3222 database preflight checks: 11/11 PASS.
- Total focused source checks in this batch: 59/59 PASS.

## Install/build status
The current execution environment has Node 22.16.0 and npm 10.9.2, which meet the declared minimum. An `npm install --ignore-scripts --no-audit --no-fund` attempt timed out while reaching the npm registry; `node_modules` is incomplete. Therefore dependency installation, Next.js production build, PostgreSQL connections/migrations, Windows PowerShell execution, browser login and owner review remain NOT VERIFIED. The new version checks are static-tested; the PowerShell script has not been executed on Windows.

## Release decision
This is a setup-toolchain compatibility correction, not a completed Owner Preview. Phase 1 remains IN PROGRESS and not approved for live business use. Do not proceed to Phase 2 before the actual Owner Preview is built, run and reviewed by the owner.
