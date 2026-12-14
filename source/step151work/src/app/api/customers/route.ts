import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Customer request failed.' }, { status });
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('customers', 'view');
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const { rows } = await pool.query(
      `SELECT id, customer_code, customer_name, owner_name, mobile_number, area, address,
              opening_balance, credit_limit, advance_balance, remarks, is_active, created_at
       FROM customers
       WHERE ($1 = '' OR customer_code ILIKE '%' || $1 || '%' OR customer_name ILIKE '%' || $1 || '%'
              OR COALESCE(owner_name,'') ILIKE '%' || $1 || '%' OR COALESCE(mobile_number,'') ILIKE '%' || $1 || '%')
       ORDER BY customer_name`, [q]
    );
    return NextResponse.json({ customers: rows });
  } catch (e) { return fail(e); }
}

async function POSTImpl(req: NextRequest) {
  try {
    await requirePermission('customers', 'create');
    const body = await req.json();
    const name = String(body.customerName || '').trim();
    if (!name) throw new Error('Customer name is required.');
    const opening = Number(body.openingBalance || 0);
    const credit = Number(body.creditLimit || 0);
    if (!Number.isFinite(opening) || !Number.isFinite(credit) || credit < 0) throw new Error('Opening balance and credit limit must be valid numbers.');
    const code = String(body.customerCode || '').trim() || `CUS-${Date.now().toString().slice(-9)}`;
    const { rows } = await pool.query(
      `INSERT INTO customers (customer_code, customer_name, owner_name, mobile_number, area, address, opening_balance, credit_limit, remarks)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, customer_code, customer_name, owner_name, mobile_number, area, address, opening_balance, credit_limit, advance_balance, remarks, is_active`,
      [code, name, body.ownerName || null, body.mobileNumber || null, body.area || null, body.address || null, opening, credit, body.remarks || null]
    );
    return NextResponse.json({ customer: rows[0] }, { status: 201 });
  } catch (e) { return fail(e); }
}

async function PATCHImpl(req: NextRequest) {
  try {
    await requirePermission('customers', 'edit');
    const body = await req.json();
    if (!body.id || typeof body.isActive !== 'boolean') throw new Error('Customer ID and active status are required.');
    const { rows } = await pool.query(
      `UPDATE customers SET is_active=$2, updated_at=NOW() WHERE id=$1
       RETURNING id, customer_code, customer_name, is_active`, [body.id, body.isActive]
    );
    if (!rows.length) return NextResponse.json({ error: 'Customer not found.' }, { status: 404 });
    return NextResponse.json({ customer: rows[0] });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
