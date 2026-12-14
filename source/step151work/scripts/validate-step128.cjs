const fs=require('fs');
const migration=fs.readFileSync('migrations/044_business_activity_event_capture.sql','utf8');
const route=fs.readFileSync('src/app/api/activity-history/route.ts','utf8');
const component=fs.readFileSync('src/components/ActivityHistoryManager.tsx','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const checks=[
 ['STEP128 numbered migration exists',fs.existsSync('migrations/044_business_activity_event_capture.sql')],
 ['Business activity event table is created',migration.includes('CREATE TABLE IF NOT EXISTS public.business_activity_events')],
 ['Event actor can reference an employee account',migration.includes('actor_user_id UUID REFERENCES public.users(id)')],
 ['Actor fallback uses transaction-local user ID',migration.includes("current_setting('app.user_id', TRUE)")],
 ['Actor fallback uses transaction-local user name',migration.includes("current_setting('app.user_name', TRUE)")],
 ['Common created/updated/approved actor columns are inferred',migration.includes("row_state->>'created_by'")&&migration.includes("row_state->>'updated_by'")&&migration.includes("row_state->>'approved_by'")],
 ['Credential and token fields are redacted',migration.includes("'password_hash'")&&migration.includes("'refresh_token'")&&migration.includes("'api_key'")],
 ['Insert operations are captured',migration.includes('AFTER INSERT OR UPDATE OR DELETE')],
 ['Update operations are captured',migration.includes("TG_OP = 'UPDATE'")],
 ['Delete operations are captured',migration.includes("TG_OP = 'DELETE'")],
 ['Unchanged updates are skipped',migration.includes('row_state IS NOT DISTINCT FROM old_state')],
 ['Core sales and purchase tables are covered',migration.includes("'sales_invoices'")&&migration.includes("'purchase_invoices'")],
 ['Returns and payment allocation tables are covered',migration.includes("'sales_returns'")&&migration.includes("'purchase_returns'")&&migration.includes("'customer_payment_allocations'")&&migration.includes("'vendor_payment_allocations'")],
 ['Inventory and stock tables are covered',migration.includes("'warehouse_stock'")&&migration.includes("'stock_ledger'")&&migration.includes("'stock_transfers'")],
 ['Cash bank and cheque tables are covered',migration.includes("'cash_bank_transactions'")&&migration.includes("'cheques'")],
 ['Expenses and accounting tables are covered',migration.includes("'expenses'")&&migration.includes("'journal_entries'")&&migration.includes("'journal_lines'")],
 ['Trigger installer checks table existence',migration.includes("to_regclass('public.' || table_name)")],
 ['Event history mutation is blocked',migration.includes('prevent_business_activity_event_mutation')&&migration.includes('BEFORE UPDATE OR DELETE')],
 ['Activity API unions business events',route.includes('FROM business_activity_events b')&&route.includes("'BUSINESS_EVENT'::text AS source")],
 ['API validates new source filter',route.includes("'BUSINESS_EVENT'")],
 ['API describes trigger-based business coverage',route.includes('Database triggers capture INSERT, UPDATE and DELETE')],
 ['UI exposes all business module changes filter',component.includes('value="BUSINESS_EVENT"')],
 ['UI labels the new business activity source',component.includes("row.source==='BUSINESS_EVENT'?'Business Change'")],
 ['STEP128 validation command is configured',pkg.scripts?.['validate:step128']==='node scripts/validate-step128.cjs'],
 ['Consolidated validation includes STEP128',consolidated.includes('validate-step128.cjs')],
 ['Migration runner picks up migration 044',fs.readFileSync('scripts/migration-utils.cjs','utf8').includes('/^\\d+_[a-z0-9_-]+\\.sql$/i')]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP128: ${checks.length-failed}/${checks.length} business activity-capture checks passed`);if(failed)process.exit(1);
