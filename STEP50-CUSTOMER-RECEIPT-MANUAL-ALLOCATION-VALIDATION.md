# Step 50 — Customer Receipt Manual Allocation Validation

- Server-side receipt posting now rejects an empty manual-allocation list. This prevents a request that claims to use manual invoice allocation from silently treating the entire receipt as an unallocated customer advance.
- The service rejects conflicting allocation instructions when both `manualAllocations` and `specificInvoiceId` are supplied.
- Existing manual allocation safeguards remain: duplicate invoice rejection, positive amounts, total allocations not exceeding receipt amount, invoice ownership/status checks, and outstanding-balance checks under row locks.
- No approved screen design, logo, colors, layout, or controls were changed.

Validation performed: source-level assertions and ZIP integrity check. Full Next.js build and live PostgreSQL integration tests remain unverified because dependencies/database are not installed in this environment.
