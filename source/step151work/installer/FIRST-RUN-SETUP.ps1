# AI TRADING ERP first-run setup assistant (Windows PowerShell 5.1+)
# This script detects prerequisites and guides setup; it does not silently alter existing databases.
$ErrorActionPreference = 'Stop'
$Root = Join-Path $PSScriptRoot '..'
$Root = [System.IO.Path]::GetFullPath($Root)
Write-Host ""
Write-Host "AI TRADING ERP - First Run Setup" -ForegroundColor Cyan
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
  Write-Host "Node.js NOT detected. Required: Node.js 20.9+." -ForegroundColor Yellow
}
if ($npm) {
  $npmVersion = (& $npm --version).Trim()
  Write-Host "npm detected: $npmVersion" -ForegroundColor Green
} else {
  Write-Host "npm NOT detected." -ForegroundColor Yellow
}
if ($psql) {
  Write-Host "PostgreSQL client detected: $psql" -ForegroundColor Green
} else {
  Write-Host "PostgreSQL psql client not found in PATH." -ForegroundColor Yellow
}
if ($pgService) {
  Write-Host "PostgreSQL service(s) detected:" -ForegroundColor Green
  $pgService | ForEach-Object { Write-Host ("  {0} : {1}" -f $_.Name,$_.Status) }
} else {
  Write-Host "No PostgreSQL Windows service detected. PostgreSQL 15+ is required for local setup." -ForegroundColor Yellow
}

if (-not (Test-Path (Join-Path $Root 'package.json'))) {
  Write-Host "ERROR: package.json missing at $Root" -ForegroundColor Red
  Read-Host "Press Enter to close"
  exit 1
}
if (-not (Test-Path (Join-Path $Root '.env'))) {
  $example = Join-Path $Root '.env.example'
  if (Test-Path $example) {
    Copy-Item $example (Join-Path $Root '.env')
    Write-Host "Created .env from .env.example. Configure disposable preview DB credentials before continuing." -ForegroundColor Yellow
  } else {
    Write-Host ".env.example is missing; environment configuration must be created manually." -ForegroundColor Yellow
  }
}
if (-not $node -or -not $npm) {
  Write-Host "Install Node.js 20.9+ (includes npm), then reopen this assistant." -ForegroundColor Yellow
  Write-Host "Official site: https://nodejs.org/"
  Read-Host "Press Enter to close"
  exit 0
}
Write-Host ""
Write-Host "Detected environment only. No npm install, build, database migration, or live-data operation was performed." -ForegroundColor Cyan
Write-Host "For isolated Owner Preview instructions, open owner-preview-tools\README-OWNER-PREVIEW-WINDOWS.txt."
Read-Host "Press Enter to close"
