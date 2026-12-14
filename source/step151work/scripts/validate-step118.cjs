const fs = require('fs');
const page = fs.readFileSync('src/app/(erp)/[module]/page.tsx','utf8');
const layout = fs.readFileSync('src/app/(erp)/layout.tsx','utf8');
const component = fs.readFileSync('src/components/ReconciliationAuditDashboard.tsx','utf8');
const css = fs.readFileSync('src/app/globals.css','utf8');
const hub = fs.readFileSync('src/components/ReportsHub.tsx','utf8');
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
const checks = [
 ['central audit dashboard component exists', component.includes('export default function ReconciliationAuditDashboard')],
 ['stock ledger reconciliation included', component.includes('/api/inventory/reconciliation')],
 ['stock accounting reconciliation included', component.includes('/api/inventory/accounting-reconciliation')],
 ['cash and bank reconciliation included', component.includes('/api/cash-bank/reconciliation')],
 ['customer and vendor reconciliation included', component.includes('/api/party-ledger/reconciliation')],
 ['damage write-off reconciliation included', component.includes('/api/damage-stock/reconciliation')],
 ['date range filters provided', component.includes('type="date"') && component.includes('from') && component.includes('to')],
 ['as-of date filter provided', component.includes('asOf')],
 ['all audit calls run as a coordinated batch', component.includes('Promise.all(initial.map')],
 ['requests bypass browser cache', component.includes("cache: 'no-store'")],
 ['per-module failures displayed without hiding other results', component.includes('item.error') && component.includes('Unavailable')],
 ['record and exception summary displayed', component.includes('Records checked') && component.includes('Exceptions found')],
 ['dashboard explicitly read-only', component.includes('This dashboard is read-only')],
 ['no automatic balance changes are offered', !component.includes('method: \'POST\'')],
 ['dashboard is registered as an ERP module', page.includes("'audit-dashboard'")],
 ['dashboard uses general-ledger view permission', page.includes("module==='audit-dashboard'?'general-ledger':module")],
 ['dashboard component is rendered by module router', page.includes('<ReconciliationAuditDashboard/>')],
 ['dashboard is in ERP navigation', layout.includes("['audit-dashboard','Audit Dashboard']")],
 ['dashboard navigation uses general-ledger permission', layout.includes("href === 'audit-dashboard' ? 'general-ledger' : href")],
 ['dashboard is linked from Reports Hub', hub.includes("href: '/audit-dashboard'")],
 ['responsive dashboard styling exists', css.includes('.audit-grid') && css.includes('@media(max-width:600px)')],
 ['consolidated validation includes step118', pkg.scripts['validate:consolidated']?.includes('validate-step118.cjs')],
];
let failed=0; for (const [name,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if(!ok) failed++; }
console.log(`STEP118: ${checks.length-failed}/${checks.length} passed`); if(failed) process.exit(1);
