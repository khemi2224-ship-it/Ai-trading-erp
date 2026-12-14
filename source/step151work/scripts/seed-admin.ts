import 'dotenv/config';
import { pool } from '../src/lib/db';
import { hashPassword } from '../src/lib/auth';

async function main() {
  const username = process.env.ADMIN_USERNAME || 'superadmin';
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) throw new Error('Set a unique ADMIN_PASSWORD of at least 12 characters in your environment before seeding.');
  const fullName = process.env.ADMIN_NAME || 'Super Admin';

  const { rows: roleRows } = await pool.query<{ id: number }>(`SELECT id FROM roles WHERE code = 'SUPER_ADMIN'`);
  if (!roleRows.length) throw new Error('SUPER_ADMIN role missing. Run schema.sql first.');

  const passwordHash = await hashPassword(password);
  await pool.query(
    `INSERT INTO users (full_name, username, password_hash, role_id, can_give_discount, is_active)
     VALUES ($1,$2,$3,$4,TRUE,TRUE)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_active = TRUE`,
    [fullName, username, passwordHash, roleRows[0].id]
  );
  console.log(`Super Admin ready -> username: ${username}`);
  await pool.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
