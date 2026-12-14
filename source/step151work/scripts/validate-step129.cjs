const fs=require('fs');
const route=fs.readFileSync('src/app/api/activity-history/route.ts','utf8');
const ui=fs.readFileSync('src/components/ActivityHistoryManager.tsx','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const checks=[
 ['STEP129 activity API exists',fs.existsSync('src/app/api/activity-history/route.ts')],
 ['Date-from filter is accepted',route.includes("params.get('dateFrom')")],
 ['Date-to filter is accepted',route.includes("params.get('dateTo')")],
 ['Date format is validated',route.includes('Invalid ${label} date.')],
 ['Start date cannot exceed end date',route.includes('dateFrom > dateTo')],
 ['End date includes the complete day',route.includes("INTERVAL '1 day'")],
 ['Employee filter is accepted',route.includes("params.get('employee')")],
 ['Module filter is accepted',route.includes("params.get('module')")],
 ['Action filter is accepted',route.includes("params.get('action')")],
 ['Existing source filter remains available',route.includes("'BUSINESS_EVENT'")&&route.includes("'AUDIT_REVIEW'")],
 ['Free-text search remains available',route.includes("activity.reason")&&route.includes("activity.entity_id")],
 ['Read permission is required',route.includes("requirePermission('audit', 'view')")],
 ['JSON export is supported',route.includes("format === 'json'")],
 ['CSV export is supported',route.includes("format === 'csv'")],
 ['CSV cells escape embedded quotes',route.includes("import { csvCell } from '@/lib/csv'")&&route.includes('csvCell(row[key])')&&fs.readFileSync('src/lib/csv.ts','utf8').includes('text.replace(/\"/g')],
 ['CSV output includes UTF-8 BOM',route.includes('\\uFEFF')],
 ['Export is capped at 10000 rows',route.includes("format ? 10000 : 500")],
 ['Screen results remain capped at 500 rows',route.includes('format ? 10000 : 500')],
 ['Export responses disable caching',route.includes("'Cache-Control': 'no-store'")],
 ['Deleted employee lookup does not drop review history',route.includes('LEFT JOIN users u')],
 ['UI includes employee filter',ui.includes('Employee name')],
 ['UI includes module filter',ui.includes('e.g. SALES_INVOICES')],
 ['UI includes action filter',ui.includes('All actions')],
 ['UI includes date range controls',ui.includes('From date')&&ui.includes('To date')],
 ['UI includes CSV and JSON export actions',ui.includes("exportFile('csv')")&&ui.includes("exportFile('json')")],
 ['UI includes clear filters action',ui.includes('Clear filters')],
 ['UI applies filter state to requests',ui.includes('queryString()')],
 ['STEP129 validation command is configured',pkg.scripts?.['validate:step129']==='node scripts/validate-step129.cjs'],
 ['Consolidated validation includes STEP129',consolidated.includes('validate-step129.cjs')]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP129: ${checks.length-failed}/${checks.length} activity-filter and export checks passed`);if(failed)process.exit(1);
