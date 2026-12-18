const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/bank-reconciliation/route.ts');
const ui=read('src/components/BankReconciliationManager.tsx');
const migration=read('migrations/050_bank_reconciliation_statement_history.sql');
const checks=[
 ['statement header persists account and statement period',migration.includes('cash_bank_account_id')&&migration.includes('period_from DATE')&&migration.includes('period_to DATE')],
 ['statement header persists opening, closing, selected movement and difference',migration.includes('statement_opening')&&migration.includes('statement_closing')&&migration.includes('selected_movement')&&migration.includes('difference NUMERIC')],
 ['statement header records user, timestamp and reconciled count',migration.includes('reconciled_by UUID')&&migration.includes('reconciled_at TIMESTAMPTZ')&&migration.includes('reconciled_count INTEGER')],
 ['exact transaction membership is persisted with unique transaction protection',migration.includes('bank_reconciliation_statement_items')&&migration.includes('cash_bank_transaction_id UUID NOT NULL UNIQUE')],
 ['same bank account and statement period cannot be finalized twice',migration.includes('UNIQUE (cash_bank_account_id, period_from, period_to)')],
 ['GET exposes saved statement history and item counts',api.includes('saved_item_count')&&api.includes('statements: statements.rows')],
 ['POST stores the authenticated operator with statement values',api.includes('const user = await requirePermission')&&api.includes('user.userId')&&api.includes('INSERT INTO bank_reconciliation_statements')],
 ['POST stores selected transaction membership in the same DB transaction',api.includes('INSERT INTO bank_reconciliation_statement_items')&&api.includes("await client.query('BEGIN')")],
 ['POST checks that all selected rows were newly marked reconciled',api.includes('marked.rowCount !== ids.length')&&api.includes('is_reconciled=FALSE')],
 ['UI displays saved statement history and its saved item count',ui.includes('Saved Statement Reconciliation History')&&ui.includes('saved_item_count')]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP146: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
