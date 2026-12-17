# Ai-trading-erp

## Windows cloud validation

The isolated `cloud/windows-validation` branch includes a GitHub Actions workflow at `.github/workflows/windows-cloud-validation.yml`.

The workflow runs on GitHub-hosted Windows (`windows-latest`) with Node.js 22. It installs dependencies using `npm ci`, runs the Next.js production build, and uploads the `.next` output as a short-retention artifact when the build succeeds.

Trigger it by pushing to this branch or using the workflow's **Run workflow** button. This workflow validates the web production build only; it does not yet package an Electron installer or validate PostgreSQL connectivity, printing, or office-PC installation.
