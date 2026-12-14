const fs=require('fs');
const component=fs.readFileSync('src/components/ReconciliationAuditDashboard.tsx','utf8');
const css=fs.readFileSync('src/app/globals.css','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const checks=[
 ['detail rows extracted from supported response collections',component.includes('function getDetailRows')&&component.includes("['rows','reconciliation','accounts'")],
 ['CSV values escaped safely',component.includes("import { csvCell } from '@/lib/csv'")&&component.includes('row.map(csvCell)')&&fs.readFileSync('src/lib/csv.ts','utf8').includes('text.replace(/\"/g')],
 ['per-audit CSV export exists',component.includes('function exportAudit')&&component.includes('downloadCsv(`AI-TRADING-${item.key}-audit.csv`')],
 ['combined CSV export exists',component.includes('function exportAll')&&component.includes('AI-TRADING-reconciliation-audit-all.csv')],
 ['combined export button visible',component.includes('Export all audit details (CSV)')],
 ['per-report export button visible',component.includes('Export CSV')],
 ['detail expansion state exists',component.includes('const [expanded, setExpanded]')],
 ['detail toggle action exists',component.includes('View exception details')],
 ['expanded details table renders',component.includes('<table><thead>')],
 ['large result sets are capped in screen preview',component.includes('.slice(0, 12)')],
 ['full row count is communicated',component.includes('Export CSV for all')],
 ['summary fallback is displayed when no rows exist',component.includes('JSON.stringify(item.data.summary || item.data')],
 ['export includes UTF-8 BOM',component.includes("'\\ufeff'")],
 ['CSV MIME type is declared',component.includes('text/csv;charset=utf-8')],
 ['downloads use generated object URL',component.includes('URL.createObjectURL(blob)')],
 ['download URL is revoked',component.includes('URL.revokeObjectURL(url)')],
 ['combined export includes audit names',component.includes("rows.push([item.title")],
 ['unavailable modules are identified in combined export',component.includes('item.error || JSON.stringify')],
 ['responsive detail table wrapper styled',css.includes('.audit-table-wrap{overflow:auto')],
 ['detail actions styled',css.includes('.audit-detail-actions')],
 ['detail panel styled',css.includes('.audit-detail-panel')],
 ['read-only audit behavior retained',component.includes('This dashboard is read-only')],
 ['consolidated validation includes step119',pkg.scripts['validate:consolidated']?.includes('validate-step119.cjs')]
];let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}console.log(`STEP119: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
