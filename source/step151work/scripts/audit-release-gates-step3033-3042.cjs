'use strict';
// Offline source audit for release-critical capabilities. This is deliberately
// conservative: a missing capability is reported as a blocker, never inferred
// from a planning document or a historical test report.
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const read = (p) => fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), 'utf8') : '';
const walk = (dir) => {
  const base = path.join(root, dir);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
};
const sourceFiles = [...walk('src'), ...walk('scripts')].filter((p) => /\.(ts|tsx|js|cjs)$/.test(p));
const source = sourceFiles.map(read).join('\n');
const runtimeSource = walk('src').filter((p) => /\.(ts|tsx|js|cjs)$/.test(p)).map(read).join('\n');
const apiRoutes = walk('src/app/api').filter((p) => p.endsWith('/route.ts'));
const unauthenticatedNonAuthRoutes = apiRoutes.filter((p) => !p.includes('/api/auth/') && !/requirePermission|getSessionUser/.test(read(p)));
const login = read('src/app/api/auth/login/route.ts');
const middleware = read('src/middleware.ts');
const auth = read('src/lib/auth.ts');
const results = [];
const check = (name, ok, detail, severity = 'BLOCKER') => results.push({ name, ok: !!ok, detail, severity });
check('API route authentication coverage', unauthenticatedNonAuthRoutes.length === 0,
  unauthenticatedNonAuthRoutes.length ? `Routes without visible auth guard: ${unauthenticatedNonAuthRoutes.join(', ')}` : `${apiRoutes.length} route files scanned; auth login/logout are the only expected public routes.`);
check('Session cookie uses HttpOnly and SameSite protections', /httpOnly:\s*true/.test(auth) && /sameSite:\s*'lax'/.test(auth),
  'Session cookie configuration inspected in src/lib/auth.ts.');
check('Production session cookie requires HTTPS', /secure:\s*process\.env\.NODE_ENV\s*===\s*'production'/.test(auth),
  'Secure cookie flag is tied to production environment.');
check('JWT issuer, audience, expiry and algorithm are constrained', /setIssuer\('ai-trading-erp'\)/.test(auth) && /setAudience\('ai-trading-erp-users'\)/.test(auth) && /setExpirationTime\('12h'\)/.test(auth) && /algorithms:\s*\['HS256'\]/.test(auth),
  'JWT creation and verification constraints inspected.');
check('Login endpoint has database-backed brute-force throttling', /isLoginTemporarilyBlocked/.test(login) && /recordFailedLogin/.test(login) && /clearFailedLogins/.test(login) && /login_attempt_limits/.test(read('src/lib/login-rate-limit.ts')) && /login_attempt_limits/.test(read('migrations/053_login_brute_force_rate_limit.sql')),
  'Checks login route integration, hashed-key rate-limit service and migration 053.');
const modeSession = read('src/lib/database-mode-session.ts');
const dbMode = read('src/lib/db.ts');
const modeUi = read('src/components/DatabaseModeControl.tsx');
const modeRoute = read('src/app/api/settings/database-mode/route.ts');
const privateBusinessRoutes = apiRoutes.filter((p) => !p.includes('/api/auth/') && !p.endsWith('/api/settings/database-mode/route.ts'));
const allPrivateRoutesWrapped = privateBusinessRoutes.length === 45 && privateBusinessRoutes.every((p) => /withRequestDatabaseMode/.test(read(p)));
check('Owner Preview/Test Mode is implemented in runtime source',
  /resolveRequestDatabaseMode/.test(modeSession) && /DatabaseModeControl/.test(read('src/app/(erp)/layout.tsx')) && /TEST MODE · DUMMY DATA/.test(modeUi),
  'Signed server-side mode selector, Super Admin UI indicator, and explicit TEST label are present.');
check('Test Mode has isolated database boundary and protected selection',
  /assertTestDatabaseIsolated/.test(dbMode) && /TEST_DATABASE_URL/.test(dbMode) && /normalizedConnectionIdentity/.test(dbMode) && /roleCode !== 'SUPER_ADMIN'/.test(modeSession) && allPrivateRoutesWrapped,
  `${privateBusinessRoutes.length} private business routes checked; each must use the signed request-mode wrapper and the TEST database must differ from LIVE.`);
check('Printable Super Admin and employee user manuals exist', fs.existsSync(path.join(root, 'manuals/AI-TRADING-USER-MANUAL-EN-UR.md')) && fs.existsSync(path.join(root, 'manuals/AI-TRADING-ADMIN-MANUAL-EN-UR.md')),
  'Bilingual standalone Markdown manuals are present under manuals/; print from a Markdown viewer or browser to PDF.');
check('Middleware sets baseline browser security headers', /X-Frame-Options/.test(middleware) && /X-Content-Type-Options/.test(middleware) && /Referrer-Policy/.test(middleware),
  'X-Frame-Options, nosniff and Referrer-Policy are present.', 'REVIEW');
check('Build dependencies are installed locally', fs.existsSync(path.join(root, 'node_modules/.bin/next')) && fs.existsSync(path.join(root, 'node_modules/.bin/tsc')),
  'Next.js and TypeScript binaries are absent; no production build can run.');

for (const r of results) console.log(`${r.ok ? 'PASS' : r.severity} ${r.name}: ${r.detail}`);
const passed = results.filter((r) => r.ok).length;
const blockers = results.filter((r) => !r.ok && r.severity === 'BLOCKER').length;
console.log(`Release gate source audit: ${passed}/${results.length} passed; ${blockers} blockers; ${results.length - passed - blockers} review items.`);
if (blockers) process.exitCode = 1;
