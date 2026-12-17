# Windows Owner Preview diagnostic checklist

Run the read-only diagnostic script from the project root:

```powershell
.\owner-preview-tools\DIAGNOSE-OWNER-PREVIEW-WINDOWS.ps1
```

The script checks Node.js/npm versions, required .env keys without printing secret values, PostgreSQL URL parsing, host DNS/TCP reachability, npm registry connectivity, cache presence, and the production build marker. It does not install dependencies, run migrations, or launch the ERP.

If it reports blockers, address only those items and rerun the diagnostic. A passing diagnostic is not an end-to-end verification: the actual production build, migrations, login, invoice/report workflows, and installer launch still need testing on Windows with the configured disposable databases.

Never paste .env contents, passwords, AUTH_SECRET, full database URLs, or customer/business records into an issue or chat. Share only the diagnostic output, which is designed to redact these values.
