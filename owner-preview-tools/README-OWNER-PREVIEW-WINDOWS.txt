AI TRADING ERP - Owner Preview Windows bootstrap

1. Extract the complete Master ZIP to a writable folder.
2. Install Node.js 20.9.0 or newer, npm 10.9.0 or newer, and PostgreSQL 15+ on the Windows PC.
3. Open PowerShell in the source/step151work folder.
4. Run: .\owner-preview-tools\START-OWNER-PREVIEW-WINDOWS.ps1
5. On first run it creates .env from .env.example and stops. Edit .env:
   - Set DATABASE_URL to a disposable development database whose name includes dev, development, demo, preview or staging.
   - Set TEST_DATABASE_URL to a DIFFERENT disposable database whose name includes test, testing or preview.
   - Set unique AUTH_SECRET (at least 32 characters).
   - Set unique ADMIN_PASSWORD (at least 12 characters).
6. Run the PowerShell script again. Before downloading or installing packages, it
   runs a dependency-free Node configuration gate that validates required settings,
   credential lengths, disposable database names, and distinct configured database
   URL identities without displaying secrets. It then checks npm registry access
   with a 20-second timeout and runs npm ci with a 60-second per-request timeout
   and two retries. It performs read-only connections to both databases, compares server-side database
   identities, then builds the app. It creates the base schema only when a database
   is empty, applies migrations to both disposable development/auth and TEST
   databases, and seeds the Super Admin only in the development/auth database.
7. Start with: .\owner-preview-tools\RUN-OWNER-PREVIEW-WINDOWS.ps1. It loads the
   project .env values, reruns the dependency-free configuration gate, repeats the
   read-only PostgreSQL safety check, verifies
   the production build exists, and starts the built production server. It restores
   the PowerShell session environment when the server stops. Log in and confirm the persistent TEST label
   before entering sample transactions. Never switch this preview to LIVE.
8. Do not use real company/live data in Owner Preview.

The preflight checks connectivity and distinct server-side database identities in
read-only transactions; it does not write data. The initializer never drops or
truncates tables: it initializes an empty database transactionally or verifies
that a non-empty database already has the required core tables. Migrations run
only after the build succeeds. It does not claim
that login, business workflows, reports, print/PDF, mobile UAT, or backup/restore
have passed. Those remain required Owner Preview acceptance checks after the app
builds and TEST DB is available. Keep the original archive and all existing data unchanged.

OWNER PREVIEW SAFETY LOCK
------------------------
When started with RUN-OWNER-PREVIEW-WINDOWS.ps1, the app process is forced into
Owner Preview safety mode. A browser with no mode cookie starts on the isolated
TEST_DATABASE_URL automatically. The mode banner shows “TEST MODE · DUMMY DATA ·
PREVIEW LOCK”; the Live Mode control is hidden and the server rejects any LIVE
mode request with HTTP 403. The launcher restores the previous process environment
when it exits. This lock applies only to this launcher process; it does not alter
the normal production application's default LIVE behavior.

NETWORK TROUBLESHOOTING
----------------------
If the registry check fails, the script stops before installing packages, building,
or running database migrations. Check that the PC has working internet access,
DNS can resolve registry.npmjs.org, any required proxy is configured in npm, and
a firewall is not blocking HTTPS. Then rerun the bootstrap script. If npm ci fails,
check free disk space and package-lock.json integrity. The project cannot be installed
offline unless all exact locked package tarballs are already present in npm's cache.
Do not replace the lockfile or use unpinned packages as a workaround.

READ-ONLY DIAGNOSTICS BEFORE SETUP
---------------------------------
If setup fails or you are unsure whether this computer is ready, open PowerShell in
this project folder and run:
  .\owner-preview-tools\DIAGNOSE-OWNER-PREVIEW-WINDOWS.ps1
This checks Node/npm versions, required .env key presence (without displaying values),
PostgreSQL hostname/TCP reachability, npm registry access, npm cache status, and whether
a production build marker exists. It does not install packages, change .env, create a
database, or run migrations. A passing diagnostic does not replace the actual setup,
PostgreSQL migration, login, and owner acceptance tests.

DEPENDENCY-FREE CONFIGURATION GATE
----------------------------------
The bootstrap and runtime launcher also execute scripts/owner-preview-env-preflight.cjs.
It uses only Node built-ins, so it runs before npm ci. It rejects missing/placeholder
credentials, short secrets/passwords, malformed PostgreSQL URLs, production-looking
database names, and identical configured development/TEST database identities. It
never prints credential values and makes no changes. Server-side identity and actual
connectivity are still verified separately by check:owner-preview-db.
