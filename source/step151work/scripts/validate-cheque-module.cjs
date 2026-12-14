const fs = require('fs');
const path = require('path');
const root = process.cwd();
const apiPath = path.join(root, 'src/app/api/cheques/route.ts');
const uiPath = path.join(root, 'src/components/ChequesManager.tsx');
const api = fs.readFileSync(apiPath, 'utf8');
const ui = fs.readFileSync(uiPath, 'utf8');
const checks = [
  ['cheque API exists', fs.existsSync(apiPath)],
  ['view/create/edit permission checks', /requirePermission\('cheques','view'\)/.test(api) && /requirePermission\('cheques','create'\)/.test(api) && /requirePermission\('cheques','edit'\)/.test(api)],
  ['date validation and range guard', /function validDate/.test(api) && /fromDate>toDate/.test(api)],
  ['duplicate cheque protection', /uq_cheques_direction_number_bank_normalized/.test(api) && /lower\(btrim\(cheque_number\)\)/.test(api)],
  ['restricted status transitions', /const transitions/.test(api) && /transitions\[row\.direction\]/.test(api)],
  ['audit history writes', /INSERT INTO cheque_status_history/.test(api)],
  ['combined register filters', /filterStatus/.test(ui) && /filterDirection/.test(ui) && /fromDate/.test(ui) && /toDate/.test(ui)],
  ['audit search, CSV and print', /historySearch/.test(ui) && /exportHistoryCsv/.test(ui) && /printHistory/.test(ui)],
];
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
console.log(`\n${checks.length}/${checks.length} static checks passed.`);
