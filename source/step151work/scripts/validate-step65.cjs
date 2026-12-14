const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
let passed = 0, failed = 0;
function check(name, ok) {
  if (ok) { passed++; console.log(`PASS ${name}`); }
  else { failed++; console.error(`FAIL ${name}`); }
}
const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
const nodeMajor = Number(process.versions.node.split('.')[0]);
check('Node.js runtime meets documented Node 20+ requirement', nodeMajor >= 20);
check('package.json and package-lock root versions match', pkg.version === lock.version && pkg.version === lock.packages?.['']?.version);
check('package-lock root dependency declarations match package.json', JSON.stringify(pkg.dependencies) === JSON.stringify(lock.packages?.['']?.dependencies) && JSON.stringify(pkg.devDependencies) === JSON.stringify(lock.packages?.['']?.devDependencies));
check('build, start, and admin seed scripts are defined', Boolean(pkg.scripts?.build && pkg.scripts?.start && pkg.scripts?.['seed:admin']));
check('.env.example documents DATABASE_URL', /^DATABASE_URL=/m.test(envExample));
check('.env.example documents AUTH_SECRET', /^AUTH_SECRET=/m.test(envExample));
check('.env.example documents ADMIN_PASSWORD', /^ADMIN_PASSWORD=/m.test(envExample));
check('schema enables pgcrypto for UUID generation', /CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+pgcrypto/i.test(schema));
const migrationsDir = path.join(root, 'migrations');
const migrations = fs.readdirSync(migrationsDir).filter(f => /^\d+_.+\.sql$/.test(f)).sort((a,b) => Number(a.split('_')[0])-Number(b.split('_')[0]));
check('all documented migration files exist', migrations.length === 11 && ['006','007','008','010','011','012','035','036','038','039','040'].every(n => migrations.some(f => f.startsWith(n+'_'))));
check('migration instructions warn to back up and skip already-applied migrations', /backup first/i.test(readme) && /skip any migration already applied/i.test(readme));
check('README explicitly warns ERP is not production-ready', /not yet a production-ready ERP/i.test(readme) && /Do not use this build for live accounting/i.test(readme));
check('database schema and migration files are present', fs.existsSync(path.join(root, 'schema.sql')) && migrations.length > 0);
console.log(`\n${passed}/${passed+failed} deployment-readiness source checks passed.`);
if (failed) process.exit(1);
