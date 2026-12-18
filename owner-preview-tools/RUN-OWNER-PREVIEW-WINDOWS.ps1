$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
if (-not (Test-Path '.env')) { throw 'Project .env is missing. Run START-OWNER-PREVIEW-WINDOWS.ps1 first.' }
$envText = Get-Content '.env' -Raw
function Get-DotEnvValue([string]$Name) {
  $match = [regex]::Match($envText, "(?m)^$Name=(.*)$")
  if (-not $match.Success) { throw "$Name is missing from .env." }
  return $match.Groups[1].Value.Trim().Trim('"').Trim("'")
}
$Names = @('DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME')
$OriginalPreviewMode = [Environment]::GetEnvironmentVariable('OWNER_PREVIEW_MODE', 'Process')
$Values = @{}
$Original = @{}
foreach ($Name in $Names) {
  $Values[$Name] = Get-DotEnvValue $Name
  $Original[$Name] = [Environment]::GetEnvironmentVariable($Name, 'Process')
}
Write-Host 'Running dependency-free Owner Preview configuration safety gate...' -ForegroundColor Cyan
node scripts/owner-preview-env-preflight.cjs
if ($LASTEXITCODE -ne 0) { throw 'Owner Preview environment preflight failed. The application was not started.' }
if ($Values['AUTH_SECRET'].Length -lt 32) { throw 'AUTH_SECRET must be at least 32 characters.' }
if ($Values['ADMIN_PASSWORD'].Length -lt 12) { throw 'ADMIN_PASSWORD must be at least 12 characters.' }
if ($Values['DATABASE_URL'] -match 'CHANGE_ME|REPLACE_' -or $Values['TEST_DATABASE_URL'] -match 'CHANGE_ME|REPLACE_') { throw 'Replace database placeholders in .env.' }
try {
  foreach ($Name in $Names) { [Environment]::SetEnvironmentVariable($Name, $Values[$Name], 'Process') }
  # Preview must start on the isolated TEST database and cannot switch to LIVE.
  [Environment]::SetEnvironmentVariable('OWNER_PREVIEW_MODE', '1', 'Process')
  Write-Host 'Rechecking the configured development and TEST databases (read-only)...' -ForegroundColor Cyan
  npm run check:owner-preview-db
  if ($LASTEXITCODE -ne 0) { throw 'Database preflight failed. The application was not started.' }
  if (-not (Test-Path '.next/BUILD_ID')) { throw 'Production build is missing. Run START-OWNER-PREVIEW-WINDOWS.ps1 successfully first.' }
  Write-Host 'Starting the built AI TRADING Owner Preview in production mode with TEST mode forced and LIVE mode locked.' -ForegroundColor Cyan
  npm run start
  if ($LASTEXITCODE -ne 0) { throw 'Owner Preview production server stopped with an error.' }
}
finally {
  foreach ($Name in $Names) { [Environment]::SetEnvironmentVariable($Name, $Original[$Name], 'Process') }
  [Environment]::SetEnvironmentVariable('OWNER_PREVIEW_MODE', $OriginalPreviewMode, 'Process')
}
