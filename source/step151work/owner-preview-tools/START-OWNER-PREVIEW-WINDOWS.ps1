$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
Write-Host 'AI TRADING ERP - Owner Preview preparation' -ForegroundColor Cyan
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) { throw 'Install Node.js 20+ (LTS) first, then reopen PowerShell.' }
$nodeVersion = [version]((& node -p "process.versions.node").Trim())
if ($nodeVersion -lt [version]'20.9.0') { throw "Node.js 20.9.0+ required; found $((& node --version).Trim())." }
$npmVersion = [version]((& npm --version).Trim())
if ($npmVersion -lt [version]'10.9.0') { throw "npm 10.9.0+ required; found $((& npm --version).Trim()). Update npm, then rerun this script." }
if (-not (Test-Path '.env')) {
  Copy-Item '.env.example' '.env'
  Write-Host 'Created .env from template. Edit credentials and TEST database URLs before continuing.' -ForegroundColor Yellow
  throw 'Setup paused safely: configure .env with separate disposable development and TEST PostgreSQL databases. Never use live company data.'
}
$envText = Get-Content '.env' -Raw
if ($envText -notmatch '(?m)^DATABASE_URL=') { throw 'DATABASE_URL missing from .env.' }
if ($envText -notmatch '(?m)^TEST_DATABASE_URL=') { throw 'TEST_DATABASE_URL missing from .env.' }
$db = [regex]::Match($envText, '(?m)^DATABASE_URL=(.+)$').Groups[1].Value.Trim().Trim('"').Trim("'")
$test = [regex]::Match($envText, '(?m)^TEST_DATABASE_URL=(.+)$').Groups[1].Value.Trim().Trim('"').Trim("'")
if (-not $db -or -not $test -or $db -match 'CHANGE_ME' -or $test -match 'CHANGE_ME') { throw 'Replace database placeholders in .env.' }
if ($db -eq $test) { throw 'Safety stop: DATABASE_URL and TEST_DATABASE_URL must be different.' }
Write-Host 'Running dependency-free Owner Preview configuration safety gate...' -ForegroundColor Cyan
node scripts/owner-preview-env-preflight.cjs
if ($LASTEXITCODE -ne 0) { throw 'Owner Preview environment preflight failed. No packages were installed and no database changes were made.' }
Write-Host 'Checking npm registry connectivity (20-second network timeout)...' -ForegroundColor Cyan
npm ping --fetch-timeout=20000 --fetch-retries=0
if ($LASTEXITCODE -ne 0) { throw 'Cannot reach https://registry.npmjs.org. Check internet, DNS, proxy/firewall and system date/time. No dependencies were installed; fix connectivity and rerun this script.' }
Write-Host 'Installing exact locked dependencies (bounded retries and network timeout)...' -ForegroundColor Cyan
npm ci --no-audit --no-fund --fetch-timeout=60000 --fetch-retries=2
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. Check registry connectivity, available disk space and package-lock.json; no build or migrations were started.' }
$OriginalDatabaseUrl = $env:DATABASE_URL
$OriginalTestDatabaseUrl = $env:TEST_DATABASE_URL
try {
  # Force child processes to use the values read from this project's .env,
  # not any unrelated DATABASE_URL inherited from the Windows user profile.
  $env:DATABASE_URL = $db
  $env:TEST_DATABASE_URL = $test
  Write-Host 'Checking both PostgreSQL endpoints without changing data...' -ForegroundColor Cyan
  npm run check:owner-preview-db
  if ($LASTEXITCODE -ne 0) { throw 'Database preflight failed. No migrations were run.' }
  Write-Host 'Building actual application...' -ForegroundColor Cyan
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Production build failed; fix reported errors before preview.' }
  Write-Host 'Creating base schema only on empty disposable databases...' -ForegroundColor Cyan
  npm run init:owner-preview-db
  if ($LASTEXITCODE -ne 0) { throw 'Base schema initialization stopped safely; inspect output above.' }
  Write-Host 'Applying migrations to the disposable development/auth database...' -ForegroundColor Cyan
  npm run db:migrate
  if ($LASTEXITCODE -ne 0) { throw 'Development/auth database migration failed.' }
  Write-Host 'Preparing the Super Admin login on the disposable development/auth database...' -ForegroundColor Cyan
  npm run seed:admin
  if ($LASTEXITCODE -ne 0) { throw 'Super Admin seed failed; check ADMIN_PASSWORD and base schema.' }
  Write-Host 'Applying migrations to the isolated TEST business database...' -ForegroundColor Cyan
  $env:DATABASE_URL = $test
  npm run db:migrate
  if ($LASTEXITCODE -ne 0) { throw 'TEST database migration failed.' }
}
finally {
  if ($null -eq $OriginalDatabaseUrl) { Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue } else { $env:DATABASE_URL = $OriginalDatabaseUrl }
  if ($null -eq $OriginalTestDatabaseUrl) { Remove-Item Env:TEST_DATABASE_URL -ErrorAction SilentlyContinue } else { $env:TEST_DATABASE_URL = $OriginalTestDatabaseUrl }
}
Write-Host 'Build and both disposable database migrations succeeded.' -ForegroundColor Green
Write-Host 'Start the app with: .\owner-preview-tools\RUN-OWNER-PREVIEW-WINDOWS.ps1' -ForegroundColor Cyan
Write-Host 'After login, confirm the persistent TEST label before entering any sample transaction.' -ForegroundColor Yellow
Write-Host 'Do not switch to LIVE or use real company data for this preview.' -ForegroundColor Yellow
