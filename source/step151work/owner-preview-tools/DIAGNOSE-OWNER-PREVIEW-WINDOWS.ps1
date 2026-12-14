$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$script:Failures = 0
function Pass([string]$Message) { Write-Host "PASS  $Message" -ForegroundColor Green }
function Warn([string]$Message) { Write-Host "WARN  $Message" -ForegroundColor Yellow }
function Block([string]$Message) { $script:Failures++; Write-Host "BLOCK $Message" -ForegroundColor Red }
Write-Host 'AI TRADING ERP - read-only Owner Preview diagnostics' -ForegroundColor Cyan
Write-Host 'This script does not install packages, edit .env, create databases, or run migrations.' -ForegroundColor Gray
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) { Block 'Node.js and npm must both be installed.' }
else {
  try { $nodeVersion = [version]((& node -p "process.versions.node").Trim()); if ($nodeVersion -ge [version]'20.9.0') { Pass "Node.js version $nodeVersion" } else { Block "Node.js 20.9.0+ required; found $nodeVersion" } } catch { Block 'Could not read Node.js version.' }
  try { $npmVersion = [version]((& npm --version).Trim()); if ($npmVersion -ge [version]'10.9.0') { Pass "npm version $npmVersion" } else { Block "npm 10.9.0+ required; found $npmVersion" } } catch { Block 'Could not read npm version.' }
}
if (-not (Test-Path '.env')) { Block '.env is missing; run START-OWNER-PREVIEW-WINDOWS.ps1 once to create the template.' }
else {
  $envText = Get-Content '.env' -Raw
  foreach ($name in @('DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME')) {
    if ($envText -match "(?m)^$name=\s*(?!CHANGE_ME|REPLACE_)(.+)$") { Pass "$name is present (value hidden)" } else { Block "$name is missing or still a placeholder (value hidden)" }
  }
  $urls = @{}
  foreach ($name in @('DATABASE_URL','TEST_DATABASE_URL')) {
    $m = [regex]::Match($envText, "(?m)^$name=(.+)$")
    if ($m.Success) {
      $raw = $m.Groups[1].Value.Trim().Trim('"').Trim("'")
      try { $u = [uri]$raw; if ($u.Scheme -notin @('postgres','postgresql')) { throw 'scheme' }; $port = if ($u.Port -gt 0) { $u.Port } else { 5432 }; $urls[$name] = @{ Host = $u.Host; Port = $port } }
      catch { Block "$name is not a valid PostgreSQL URL (credentials hidden)." }
    }
  }
  if ($urls.ContainsKey('DATABASE_URL') -and $urls.ContainsKey('TEST_DATABASE_URL')) {
    if ($urls['DATABASE_URL'].Host -eq $urls['TEST_DATABASE_URL'].Host -and $urls['DATABASE_URL'].Port -eq $urls['TEST_DATABASE_URL'].Port) { Warn 'LIVE and TEST URLs share a host/port; confirm they identify separate PostgreSQL databases.' }
    foreach ($name in @('DATABASE_URL','TEST_DATABASE_URL')) {
      $endpoint = $urls[$name]
      try { $dns = [System.Net.Dns]::GetHostAddresses($endpoint.Host); if ($dns.Count -gt 0) { Pass "$name hostname resolves" } else { Block "$name hostname did not resolve" } } catch { Block "$name hostname DNS lookup failed" }
      if (Get-Command Test-NetConnection -ErrorAction SilentlyContinue) {
        $probe = Test-NetConnection -ComputerName $endpoint.Host -Port $endpoint.Port -WarningAction SilentlyContinue
        if ($probe.TcpTestSucceeded) { Pass "$name TCP endpoint reachable" } else { Block "$name TCP endpoint unreachable (check firewall, VPN and PostgreSQL access)" }
      } else { Warn 'Test-NetConnection unavailable; PostgreSQL TCP port was not tested.' }
    }
  }
}
if ($npm) {
  Write-Host 'Checking npm registry (10-second timeout; no package installation)...' -ForegroundColor Cyan
  npm ping --fetch-timeout=10000 --fetch-retries=0 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) { Pass 'npm registry reachable' } else { Block 'npm registry unavailable; check internet, DNS, proxy/firewall and system clock.' }
  $cache = npm cache ls 2>$null
  if ($LASTEXITCODE -eq 0 -and @($cache).Count -gt 0) { Pass 'npm cache contains entries (not proof every locked package is cached)' } else { Warn 'npm cache appears empty; an offline npm ci is not expected to work.' }
}
if (Test-Path '.next/BUILD_ID') { Pass 'Production build marker exists' } else { Warn 'Production build marker missing; app has not been confirmed build-ready.' }
if ($script:Failures -gt 0) { Write-Host "Diagnostics finished: $script:Failures blocking issue(s). No changes were made." -ForegroundColor Red; exit 1 }
Write-Host 'Diagnostics finished: no blocking checks detected. This is not proof that migrations, login, or business workflows work.' -ForegroundColor Green
exit 0
