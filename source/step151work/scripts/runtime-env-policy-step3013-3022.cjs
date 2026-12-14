const PLACEHOLDER = /^(?:CHANGE_ME|REPLACE_|YOUR_|<.*>)|CHANGE_ME|REPLACE_WITH/i;
function validateRuntimeEnv(env = {}, options = {}) {
  const errors = [];
  const db = String(env.DATABASE_URL || '').trim();
  if (!db) errors.push('DATABASE_URL is required.');
  else {
    try {
      const parsed = new URL(db);
      if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) errors.push('DATABASE_URL must use PostgreSQL.');
      if (!parsed.hostname || !parsed.pathname || parsed.pathname === '/') errors.push('DATABASE_URL must include a host and database name.');
      if (PLACEHOLDER.test(decodeURIComponent(parsed.username || '')) || PLACEHOLDER.test(decodeURIComponent(parsed.password || ''))) errors.push('DATABASE_URL still contains placeholder credentials.');
    } catch { errors.push('DATABASE_URL is not a valid URL.'); }
  }
  const secret = String(env.AUTH_SECRET || '');
  if (secret.length < 32 || PLACEHOLDER.test(secret)) errors.push('AUTH_SECRET must be a unique non-placeholder value of at least 32 characters.');
  if (options.requireSeedCredentials) {
    const password = String(env.ADMIN_PASSWORD || '');
    if (password.length < 12 || PLACEHOLDER.test(password)) errors.push('ADMIN_PASSWORD must be a non-placeholder value of at least 12 characters.');
    if (!String(env.ADMIN_USERNAME || '').trim()) errors.push('ADMIN_USERNAME is required when seeding the Super Admin.');
  }
  return { ok: errors.length === 0, errors };
}
module.exports = { validateRuntimeEnv };
