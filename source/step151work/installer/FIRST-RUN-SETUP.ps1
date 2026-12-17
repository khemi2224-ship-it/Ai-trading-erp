# AI TRADING ERP first-run onboarding assistant (Windows PowerShell 5.1+)
# This assistant detects prerequisites and guides isolated Owner Preview setup.
# It never installs software silently or modifies a live database.
$ErrorActionPreference = 'Stop'
$Root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$Prep = Join-Path $Root 'owner-preview-tools\START-OWNER-PREVIEW-WINDOWS.ps1'
$Launch = Join-Path $Root 'owner-preview-tools\RUN-OWNER-PREVIEW-WINDOWS.ps1'
Write-Host ""
Write-Host "AI TRADING ERP - First Run Onboarding" -ForegroundColor Cyan
Write-Host "Install folder: $Root"
Write-Host ""

function Find-CommandPath([string]$Name) {
  $cmd = Get-Command $Name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}
$node = Find-CommandPath 'node'
$npm = Find-CommandPath 'npm'
$psql = Find-CommandPath 'psql'
$pgService = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue

if ($node) {
  $nodeVersion = (& $node --version).Trim()
  Write-Host "Node.js detected: $nodeVersion" -ForegroundColor Green
} else {
  Write-Host "Node.js NOT detected. Required: Node.js 20.9+ (LTS)." -ForegroundColor Yellow
}
if ($npm) {
  $npmVersion = (& $npm --version).Trim()
  Write-Host "npm detected: $npmVersion" -ForegroundColor Green
} else {
  Write-Host "npm NOT detected. It is normally included with Node.js." -ForegroundColor Yellow
}
if ($psql) {
  Write-Host "PostgreSQL client detected: $psql" -ForegroundColor Green
} else {
  Write-Host "PostgreSQL psql client not found in PATH. PostgreSQL server/client setup may be needed." -ForegroundColor Yellow
}
if ($pgService) {
  Write-Host "PostgreSQL service(s) detected:" -ForegroundColor Green
  $pgService | ForEach-Object { Write-Host ("  {0} : {1}" -f $_.Name,$_.Status) }
} else {
  Write-Host "No PostgreSQL Windows service detected. PostgreSQL 15+ is required for local Owner Preview." -ForegroundColor Yellow
}

if (-not (Test-Path (Join-Path $Root 'package.json')) -or -not (Test-Path (Join-Path $Root 'package-lock.json'))) {
  Write-Host "ERROR: package.json or package-lock.json is missing." -ForegroundColor Red
  Read-Host "Press Enter to close"
  exit 1
}
if (-not (Test-Path $Prep) -or -not (Test-Path $Launch)) {
  Write-Host "ERROR: Owner Preview preparation/launcher scripts are missing." -ForegroundColor Red
  Read-Host "Press Enter to close"
  exit 1
}
if (-not $node -or -not $npm) {
  Write-Host "Install Node.js 20.9+ LTS from https://nodejs.org/ (npm included), then reopen this assistant." -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 0
}
$nodeVersionObj = [version]((& $node -p "process.versions.node").Trim())
$npmVersionObj = [version]((& $npm --version).Trim())
if ($nodeVersionObj -lt [version]'20.9.0' -or $npmVersionObj -lt [version]'10.9.0') {
  Write-Host "Required versions: Node.js 20.9+ and npm 10.9+. Update Node.js LTS from https://nodejs.org/ and reopen." -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 0
}

$envFile = Join-Path $Root '.env'
if (-not (Test-Path $envFile)) {
  $example = Join-Path $Root '.env.example'
  if (-not (Test-Path $example)) {
    Write-Host ".env.example is missing; cannot prepare configuration." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
  }
  Copy-Item $example $envFile
  Write-Host "Created .env from template. It contains placeholders and must be configured." -ForegroundColor Yellow
  Write-Host "Opening .env in Notepad. Use only disposable DEVELOPMENT and TEST databases, never live business data." -ForegroundColor Yellow
  Start-Process -FilePath 'notepad.exe' -ArgumentList ('"' + $envFile + '"') -Wait
}
Write-Host ""
Write-Host "Owner Preview requires two distinct disposable PostgreSQL databases and unique AUTH_SECRET/ADMIN_PASSWORD values." -ForegroundColor Yellow
Write-Host "The preparation script performs safety preflight, npm dependency install, app build, database initialization/migrations, and Super Admin seed." -ForegroundColor Cyan
$answer = Read-Host "Run Owner Preview preparation now? (Y/N)"
if ($answer -notin @('Y','y','YES','yes')) {
  Write-Host "Preparation skipped. Rerun this assistant from the Start Menu when ready." -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 0
}
try {
  & $Prep
  if ($LASTEXITCODE -ne 0) { throw "Owner Preview preparation returned exit code $LASTEXITCODE." }
} catch {
  Write-Host ("Preparation stopped: " + $_.Exception.Message) -ForegroundColor Red
  Write-Host "Review the diagnostic output, correct the configuration, then rerun this assistant." -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 1
}
Write-Host ""
$launchAnswer = Read-Host "Preparation passed. Start AI TRADING ERP Owner Preview now? (Y/N)"
if ($launchAnswer -in @('Y','y','YES','yes')) {
  $psArgs = '-NoProfile -ExecutionPolicy Bypass -NoExit -File "' + $Launch + '"'
  Start-Process -FilePath "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList $psArgs -WorkingDirectory $Root
  Start-Sleep -Seconds 8
  Start-Process 'http://localhost:3000'
  Write-Host "Browser opened at http://localhost:3000. Confirm TEST MODE · DUMMY DATA · PREVIEW LOCK before entering sample transactions." -ForegroundColor Green
  Write-Host "The server console window must remain open while using the ERP." -ForegroundColor Yellow
} else {
  Write-Host "You can launch later from the Start Menu Owner Preview shortcut or run RUN-OWNER-PREVIEW-WINDOWS.ps1." -ForegroundColor Cyan
}
Read-Host "Press Enter to close"
