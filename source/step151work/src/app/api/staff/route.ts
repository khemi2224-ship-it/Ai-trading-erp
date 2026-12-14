import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

const config = {
  'order-bookers': { table: 'order_bookers', prefix: 'OB', module: 'order-bookers', title: 'Order Booker' },
  salesmen: { table: 'salesmen', prefix: 'SM', module: 'salesmen', title: 'Salesman' },
} as const;
type Kind = keyof typeof config;
function getConfig(value: string) { return Object.prototype.hasOwnProperty.call(config, value) ? config[value as Kind] : null; }
function fail(error: unknown) { const status = error instanceof AuthError ? error.status : 400; return NextResponse.json({ error: error instanceof Error ? error.message : 'Staff request failed.' }, { status }); }
async function GETImpl(req: NextRequest) {
  try {
    const kind = getConfig(req.nextUrl.searchParams.get('kind') || ''); if (!kind) throw new Error('Invalid staff type.');
    await requirePermission(kind.module, 'view');
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const { rows } = await pool.query(`SELECT id, code, full_name, mobile, joining_date, leaving_date, ledger_account_id, is_active, created_at FROM ${kind.table} WHERE ($1='' OR code ILIKE '%'||$1||'%' OR full_name ILIKE '%'||$1||'%' OR COALESCE(mobile,'') ILIKE '%'||$1||'%') ORDER BY full_name`, [q]);
    return NextResponse.json({ staff: rows });
  } catch (e) { return fail(e); }
}
async function POSTImpl(req: NextRequest) {
  try {
    const body = await req.json(); const kind = getConfig(String(body.kind || '')); if (!kind) throw new Error('Invalid staff type.');
    await requirePermission(kind.module, 'create');
    const name = String(body.fullName || '').trim(); if (!name) throw new Error(`${kind.title} name is required.`);
    const code = String(body.code || '').trim() || `${kind.prefix}-${Date.now().toString().slice(-9)}`;
    const mobile = String(body.mobile || '').trim() || null;
    const joining = body.joiningDate || null; const leaving = body.leavingDate || null;
    if (joining && !/^\d{4}-\d{2}-\d{2}$/.test(joining)) throw new Error('Invalid joining date.');
    if (leaving && !/^\d{4}-\d{2}-\d{2}$/.test(leaving)) throw new Error('Invalid leaving date.');
    if (joining && leaving && leaving < joining) throw new Error('Leaving date cannot be before joining date.');
    const result = await withTransaction(async client => {
      const ledgerCode = `${kind.prefix}${code.replace(/[^A-Za-z0-9]/g,'').slice(-12)}`.toUpperCase();
      const ledgerName = `${kind.title} - ${name} (${code})`;
      const ledger = await client.query(`INSERT INTO chart_of_accounts(code,name,account_type,is_system) VALUES($1,$2,'LIABILITY',FALSE) RETURNING id`, [ledgerCode, ledgerName]);
      const inserted = await client.query(`INSERT INTO ${kind.table}(code,full_name,mobile,joining_date,leaving_date,ledger_account_id,is_active) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,code,full_name,mobile,joining_date,leaving_date,ledger_account_id,is_active`, [code,name,mobile,joining,leaving,ledger.rows[0].id, leaving ? false : true]);
      return inserted.rows[0];
    });
    return NextResponse.json({ staff: result }, { status: 201 });
  } catch (e) { return fail(e); }
}
async function PATCHImpl(req: NextRequest) {
  try {
    const body = await req.json(); const kind = getConfig(String(body.kind || '')); if (!kind) throw new Error('Invalid staff type.');
    await requirePermission(kind.module, 'edit');
    if (!body.id || typeof body.isActive !== 'boolean') throw new Error('Staff ID and active status are required.');
    const { rows } = await pool.query(`UPDATE ${kind.table} SET is_active=$2, leaving_date=CASE WHEN $2 THEN NULL ELSE COALESCE(leaving_date,CURRENT_DATE) END WHERE id=$1 RETURNING id,code,full_name,is_active,leaving_date`, [body.id,body.isActive]);
    if (!rows.length) return NextResponse.json({ error: `${kind.title} not found.` }, { status: 404 });
    return NextResponse.json({ staff: rows[0] });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
