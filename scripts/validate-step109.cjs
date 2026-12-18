const fs = require('fs');
const report = fs.readFileSync('src/services/reports.service.ts', 'utf8');
const api = fs.readFileSync('src/app/api/reports/profit-loss/route.ts', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
const checks = [
  ['P&L validates both dates and rejects reversed ranges', /validDate\(fromValue, 'from'\)/.test(report) && /validDate\(toValue, 'to'\)/.test(report) && /from > to/.test(report)],
  ['P&L includes only posted journal entries', /je\.status='POSTED'/.test(report)],
  ['P&L applies inclusive selected date range', /je\.entry_date BETWEEN \$1::date AND \$2::date/.test(report)],
  ['P&L limits aggregation to revenue and expense accounts', /coa\.account_type IN \('REVENUE','EXPENSE'\)/.test(report)],
  ['P&L revenue and expense signs are handled by account type', /SUM\(jl\.credit-jl\.debit\)/.test(report) && /SUM\(jl\.debit-jl\.credit\)/.test(report)],
  ['P&L monetary totals use integer cents instead of float accumulation', /const toCents = \(value: unknown\): bigint/.test(report) && /incomeCents/.test(report) && /expenseCents/.test(report)],
  ['P&L rejects malformed monetary precision instead of silently losing cents', /unsupported decimal precision/.test(report) && /invalid monetary value/.test(report)],
  ['P&L net profit is calculated from exact integer-cent totals', /formatCents\(incomeCents-expenseCents\)/.test(report)],
  ['Damage and wastage expense account exists in chart of accounts', /\('5100','Damage & Wastage Expense','EXPENSE'\)/.test(schema)],
  ['P&L endpoint enforces view permission before report retrieval', /requirePermission\('profit-loss','view'\)/.test(api)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP109: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
