const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'migrations/046_party_ageing_reconciliation_indexes.sql'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
const ageing = fs.readFileSync(path.join(root, 'src/app/api/ageing/route.ts'), 'utf8');
const reconcile = fs.readFileSync(path.join(root, 'src/app/api/party-ledger/reconciliation/route.ts'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const names = [
  'idx_sales_returns_invoice_date_posted',
  'idx_purchase_returns_invoice_date_posted',
  'idx_customer_alloc_invoice_receipt_active',
  'idx_vendor_alloc_purchase_payment_active',
  'idx_customer_receipts_posted_date',
  'idx_vendor_payments_posted_date',
  'idx_journal_entries_posted_date',
  'idx_journal_lines_party_account_journal',
];
const checks = [
  ['all eight report indexes exist in migration', names.every(n => migration.includes(n))],
  ['all eight report indexes exist in baseline schema', names.every(n => schema.includes(n))],
  ['customer ageing still uses as-of receipt dates', /cr\.receipt_date<=\$1::date/.test(ageing)],
  ['vendor ageing still uses as-of payment dates', /vp\.payment_date<=\$1::date/.test(ageing)],
  ['reconciliation still limits journal lines to posted entries', /je\.status='POSTED'/.test(reconcile)],
  ['migration uses idempotent CREATE INDEX IF NOT EXISTS', (migration.match(/CREATE INDEX IF NOT EXISTS/g) || []).length === 8],
  ['consolidated validator includes STEP135', pkg.scripts['validate:consolidated'].includes('validate-step135.cjs')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`${checks.length - failed}/${checks.length} STEP135 checks passed`);
if (failed) process.exit(1);
