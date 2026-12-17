# AI TRADING ERP Windows Installer Foundation

## Current scope
- Inno Setup 6 installer source (.iss).
- Installs the recovered project files into Program Files.
- Adds Start Menu shortcut and optional desktop shortcut.
- Launches a PowerShell first-run assistant that detects Node/npm/PostgreSQL and prepares a local .env from .env.example when absent.
- Does not automatically connect to or modify any existing/live database.

## Compile
1. On a Windows build machine, install Inno Setup 6.
2. Open `AI-TRADING-ERP-Setup.iss` in Inno Setup Compiler.
3. Compile and inspect the output at the configured installer-output directory.
4. Test installation/uninstallation on a clean Windows VM before distribution.

## Important limitations
This is installer source foundation, not a verified Setup.exe. The installer currently deploys the app source and setup assistant; it does not bundle Node.js, PostgreSQL, or a built Next.js production runtime. A completed distributable still needs prerequisite handling (including licensing/consent), database onboarding, production build/runtime packaging, code signing decision, and clean-PC acceptance tests. Do not use it with live company records until the ERP release gates and backup/restore rehearsal pass.
