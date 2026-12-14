# STEP 78 — Dependency Installation & Build Recovery

## Changes
- Added a cross-platform Node.js setup runner: `scripts/setup-production.cjs`.
- Added `npm run check:production-setup` for a no-install environment and lockfile preflight.
- Added `npm run setup:production`, which performs a clean `npm ci` from `package-lock.json`, then runs the actual Next.js production build.
- The runner checks Node.js 20+, required scripts/dependencies, lockfile identity and lockfile v3 before installing.
- The runner reports install/build failures and does not mark a failed build as successful.

## Validation performed in this environment
- Node.js v22.16.0 and npm 10.9.2 available.
- `node scripts/setup-production.cjs --check-only` passed.
- `npm ci --no-audit --no-fund` was attempted but timed out in this environment; the partially created `node_modules` directory was removed. Consequently, the Next.js production build was not run and is not claimed as passed.
- No application business logic or approved UI design was changed in this step.

## Run on the developer machine
From the extracted project folder, with internet access:

```bash
npm run check:production-setup
npm run setup:production
```

If install fails, verify npm registry/network access and retry. Do not delete `package-lock.json` or replace `npm ci` with an unpinned install.
