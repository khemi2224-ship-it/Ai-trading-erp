# AI TRADING ERP Windows Installer Foundation

## Current scope
- Inno Setup 6 installer source (.iss).
- Installs recovered project files into Program Files.
- Adds Start Menu shortcuts for Setup Assistant and Owner Preview (TEST Mode), plus an optional desktop Setup Assistant shortcut.
- First-run assistant detects Node/npm/PostgreSQL and guides isolated Owner Preview preparation and launch.
- Direct Owner Preview shortcut still requires configured disposable DEVELOPMENT and TEST databases and successful preparation.
- Does not automatically connect to or modify any existing/live database.

## Compile
1. On Windows, install Inno Setup 6.
2. Open AI-TRADING-ERP-Setup.iss in Inno Setup Compiler.
3. Compile and inspect installer-output.
4. Test installation/uninstallation on a clean Windows VM.

## Important limitations
This remains an installer foundation, not a fully standalone ERP package. It deploys app source and setup assistant; it does not bundle Node.js, PostgreSQL, or a built Next.js production runtime. Remaining release requirements include prerequisite handling (license/consent), database onboarding, production runtime packaging, code signing decision, and clean-PC acceptance tests. Do not use with live company records before release gates and backup/restore rehearsal pass.
