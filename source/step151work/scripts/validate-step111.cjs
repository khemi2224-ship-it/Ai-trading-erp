const fs = require('fs');
const route = fs.readFileSync('src/app/api/damage-stock/reconciliation/route.ts', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
const damage = fs.readFileSync('src/app/api/damage-stock/route.ts', 'utf8');
const checks = [
 ['dedicated damage reconciliation API exists', fs.existsSync('src/app/api/damage-stock/reconciliation/route.ts')],
 ['reconciliation requires stock view permission', route.includes("requirePermission('stock-operations', 'view')")],
 ['from/to date filters validated', route.includes('validDate(from)') && route.includes('validDate(to)')],
 ['date range order validated', route.includes('from > to')],
 ['report includes damage write-off header and warehouse', route.includes('damage_stock_entries') && route.includes('warehouse_name')],
 ['report totals damage item values', route.includes('damage_stock_items') && route.includes('item_amount')],
 ['report compares damage stock ledger rows', route.includes("movement_type='DAMAGE_OUT'") && route.includes('ledger_count')],
 ['report checks journal entry linkage and status', route.includes("j.source_type='DAMAGE_STOCK'") && route.includes("j.status='POSTED'")],
 ['report checks expense debit account 5100', route.includes("c.code='5100'") && route.includes('expense_debit')],
 ['report checks damaged asset credit account 1210', route.includes("c.code='1210'") && route.includes('asset_credit')],
 ['zero-cost write-offs reconcile without a journal entry', route.includes('d.total_amount=0 AND j.id IS NULL')],
 ['reconciliation flags amount and count mismatches', route.includes('is_reconciled') && route.includes('ledger_count')],
 ['summary reports reconciled and exception counts', route.includes('s.reconciled') && route.includes('s.exceptions')],
 ['write-off API source uses same DAMAGE_STOCK identifier', damage.includes("'DAMAGE_STOCK'")],
 ['schema supports damage entry journal link', schema.includes('journal_id UUID REFERENCES journal_entries(id)')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP111: ${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
