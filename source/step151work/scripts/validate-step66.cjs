const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const schemaPath = path.join(root, 'schema.sql');
const migrationsDir = path.join(root, 'migrations');
const read = (p) => fs.readFileSync(p, 'utf8');
const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail });
}

const schema = read(schemaPath);
const migrationFiles = fs.readdirSync(migrationsDir)
  .filter((name) => /^\d{3}_.+\.sql$/.test(name))
  .sort((a, b) => Number(a.slice(0, 3)) - Number(b.slice(0, 3)));
const expected = [
  '006_customer_master_fields.sql',
  '007_staff_master_ledgers.sql',
  '008_purchase_return_variance.sql',
  '010_cheque_status_history.sql',
  '011_journal_vouchers.sql',
  '012_cash_adjustment_approval.sql',
  '035_salesman_settlement_invoice_guard.sql',
  '036_customer_receipt_manual_allocation.sql',
  '038_advance_adjustments.sql',
  '039_cheque_duplicate_protection.sql',
  '040_invoice_credit_and_ageing_fix.sql',
];
check('Base schema exists', fs.existsSync(schemaPath));
check('All documented migration files exist', expected.every((name) => migrationFiles.includes(name)),
  `Found ${migrationFiles.length} numbered migration files`);
check('Migration files are in strictly increasing numeric order',
  migrationFiles.every((name, i) => i === 0 || Number(name.slice(0, 3)) > Number(migrationFiles[i - 1].slice(0, 3))));

const knownTables = new Set();
for (const match of schema.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][\w]*)/gi)) knownTables.add(match[1].toLowerCase());
for (const file of migrationFiles) {
  const sql = read(path.join(migrationsDir, file));
  for (const match of sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][\w]*)/gi)) knownTables.add(match[1].toLowerCase());
}
const unresolved = [];
for (const file of migrationFiles) {
  const sql = read(path.join(migrationsDir, file));
  const references = [...sql.matchAll(/REFERENCES\s+([a-zA-Z_][\w]*)/gi)].map((m) => m[1].toLowerCase());
  const alters = [...sql.matchAll(/ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-zA-Z_][\w]*)/gi)].map((m) => m[1].toLowerCase());
  for (const table of [...references, ...alters]) {
    if (!knownTables.has(table)) unresolved.push(`${file}: ${table}`);
  }
}
check('Migration table references resolve to schema or migration-created tables', unresolved.length === 0,
  unresolved.length ? unresolved.join('; ') : 'No unresolved table references');

const m039 = read(path.join(migrationsDir, '039_cheque_duplicate_protection.sql'));
check('Cheque duplicate index has a duplicate preflight guard',
  /GROUP\s+BY\s+direction\s*,\s*lower\(btrim\(cheque_number\)\)\s*,\s*lower\(btrim\(bank_name\)\)/i.test(m039) &&
  /CREATE\s+UNIQUE\s+INDEX\s+IF\s+NOT\s+EXISTS/i.test(m039));
const m040 = read(path.join(migrationsDir, '040_invoice_credit_and_ageing_fix.sql'));
check('Invoice normalization migration has a one-time history guard',
  /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+erp_migration_history/i.test(m040) &&
  /WHERE\s+migration_key\s*=\s*'040_invoice_credit_and_ageing_fix'/i.test(m040) &&
  /INSERT\s+INTO\s+erp_migration_history/i.test(m040));
check('Invoice normalization adds bounded initial-paid and credited constraints',
  /initial_paid_amount\s*>=\s*0\s+AND\s+initial_paid_amount\s*<=\s*net_amount/i.test(m040) &&
  /credited_amount\s*>=\s*0\s+AND\s+credited_amount\s*<=\s*net_amount/i.test(m040));

const readme = read(path.join(root, 'README.md'));
check('README warns that migrations require backup and ordered application',
  /numeric order/i.test(readme) && /backup/i.test(readme));
check('README keeps live-use prohibition until database validation',
  /Do not use this build for live accounting or stock records/i.test(readme));

const failed = checks.filter((item) => !item.ok);
for (const item of checks) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.detail ? ` — ${item.detail}` : ''}`);
console.log(`\nSTEP 66: ${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length) process.exitCode = 1;
