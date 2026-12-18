# Step 6 – Cash & Bank date validation

- Cash & Bank API now rejects impossible calendar dates (for example, 2026-02-31) instead of relying on permissive date parsing.
- Existing from/to ordering validation remains in place.

## Verification
- Source patch applied and reviewed.
- ZIP archive integrity is checked after packaging.
- Next.js build remains unverified because the archive does not contain an executable Next.js binary; dependency installation/build must be completed in a suitable environment before live use.
