# STEP3313–3322 — Owner Preview Windows Diagnostics
Date: 14 December 2026

## Change
Added `owner-preview-tools/DIAGNOSE-OWNER-PREVIEW-WINDOWS.ps1`, a read-only diagnostic for the owner to run before attempting setup. It checks Node.js/npm minimum versions, required `.env` key presence without printing values, PostgreSQL URL syntax, DNS and TCP reachability for configured database endpoints, npm registry reachability with a bounded timeout, npm cache availability, and the production build marker. It does not install packages, edit configuration, create databases, or run migrations.

## Verification
- STEP3313–3322 static regression checks: 12/12 PASS.
- Previous focused suites (STEP3213–3222 through STEP3303–3312): 69/69 PASS (source-level checks).
- `package.json` JSON parse: PASS.
- PowerShell execution is not available in this Linux environment; diagnostic script has not been run on Windows.

## Limitations
This is a diagnostic aid, not proof of application readiness. Actual dependency installation, production build, PostgreSQL migrations, Windows execution, browser login, accounting workflows, print/PDF, mobile UAT, and backup/restore remain NOT VERIFIED. Phase 1 remains IN PROGRESS; Phase 2 NOT STARTED. Owner review is still required before Phase 1 approval.
