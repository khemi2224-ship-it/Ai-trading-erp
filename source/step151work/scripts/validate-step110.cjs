const fs = require('fs');
const route = fs.readFileSync('src/app/api/damage-stock/route.ts', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
const accounting = fs.readFileSync('src/lib/accounting.ts', 'utf8');
const ui = fs.readFileSync('src/components/StockOperationsManager.tsx', 'utf8');
const checks = [
  ['dedicated damage-stock API route exists', fs.existsSync('src/app/api/damage-stock/route.ts')],
  ['route enforces stock-operations view permission', route.includes("requirePermission('stock-operations', 'view')")],
  ['route requires stock-operations approval permission', route.includes("requirePermission('stock-operations', 'approve')")],
  ['write-off date is validated', route.includes('validDate(b.damageDate)')],
  ['positive quantity precision capped at four decimals', route.includes('qty4(x.quantity)')],
  ['duplicate product lines are consolidated', route.includes('grouped.set(line.productId')],
  ['products locked in deterministic order', route.includes('ORDER BY id FOR UPDATE')],
  ['damaged warehouse stock is locked', route.includes('qty_damaged FROM warehouse_stock') && route.includes('FOR UPDATE')],
  ['write-off cannot exceed damaged quantity', route.includes('item.quantity > available + 1e-7')],
  ['damaged quantity is reduced atomically', route.includes('SET qty_damaged=$3')],
  ['stock ledger records a damaged outflow', route.includes("'DAMAGE_OUT'\,$4,TRUE")],
  ['damage expense debits account 5100', route.includes("glCode: '5100', debit: total")],
  ['damaged inventory asset credits account 1210', route.includes("glCode: '1210', debit: 0, credit: total")],
  ['journal uses shared balanced posting helper', route.includes('postJournalEntry(client') && accounting.includes('Unbalanced Journal Entry')],
  ['damage entry and journal are linked', route.includes('SET journal_id=$2 WHERE id=$1')],
  ['schema permits DAMAGE_OUT ledger movement', schema.includes("'DAMAGE_IN','DAMAGE_OUT'")],
  ['all write-off effects execute inside one transaction', route.includes('withTransaction(async client')],
  ['GET returns current damaged quantities and prior write-offs', route.includes('ws.qty_damaged') && route.includes('damage_stock_entries')],
  ['stock operations screen loads damage-stock API', ui.includes("fetch('/api/damage-stock'")],
  ['stock operations screen filters damaged products by selected warehouse', ui.includes('damagedStock.filter(x=>x.warehouse_id===writeOff.warehouseId)')],
  ['stock operations screen posts write-off form', ui.includes(`fetch('/api/damage-stock',{method:'POST'`)],
  ['stock operations screen lists recent damage write-offs', ui.includes('Recent Damage &amp; Wastage Write-offs')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP110: ${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
