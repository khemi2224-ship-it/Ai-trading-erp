# Step 48 — DSR Print / Save PDF

- Added a `Print / Save PDF` action to the existing DSR screen.
- Uses the browser's native print dialog; users can print or choose “Save as PDF”.
- Existing DSR filters, grouping, calculations, branding and layout were not intentionally changed.

## Validation
- Source-level check confirms the action is present in `src/components/DsrManager.tsx`.
- Full Next.js production build and live PostgreSQL integration tests remain unverified because dependencies are not installed in this environment.
