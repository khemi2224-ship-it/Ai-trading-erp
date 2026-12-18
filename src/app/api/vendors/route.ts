import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
function fail(error: unknown) { const status = error instanceof AuthError ? error.status : 400; return NextResponse.json({ error: error instanceof Error ? error.message : 'Supplier request failed.' }, { status }); }
async function GETImpl(req: NextRequest) {
  try { await requirePermission('vendors', 'view'); const q=(req.nextUrl.searchParams.get('q')||'').trim();
    const {rows}=await pool.query(`SELECT id,vendor_code,vendor_name,mobile_number,address,opening_balance,advance_balance,remarks,is_active,created_at FROM vendors WHERE ($1='' OR vendor_code ILIKE '%'||$1||'%' OR vendor_name ILIKE '%'||$1||'%' OR COALESCE(mobile_number,'') ILIKE '%'||$1||'%') ORDER BY vendor_name`,[q]);
    return NextResponse.json({vendors:rows}); } catch(e) { return fail(e); }
}
async function POSTImpl(req: NextRequest) {
  try { await requirePermission('vendors','create'); const body=await req.json(); const name=String(body.vendorName||'').trim(); if(!name) throw new Error('Supplier name is required.');
    const opening=Number(body.openingBalance||0); if(!Number.isFinite(opening)) throw new Error('Opening balance must be a valid number.');
    const code=String(body.vendorCode||'').trim()||`SUP-${Date.now().toString().slice(-9)}`;
    const {rows}=await pool.query(`INSERT INTO vendors(vendor_code,vendor_name,mobile_number,address,opening_balance,remarks) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,vendor_code,vendor_name,mobile_number,address,opening_balance,advance_balance,remarks,is_active`,[code,name,body.mobileNumber||null,body.address||null,opening,body.remarks||null]);
    return NextResponse.json({vendor:rows[0]},{status:201}); } catch(e) { return fail(e); }
}
async function PATCHImpl(req: NextRequest) {
  try { await requirePermission('vendors','edit'); const body=await req.json(); if(!body.id||typeof body.isActive!=='boolean') throw new Error('Supplier ID and active status are required.');
    const {rows}=await pool.query(`UPDATE vendors SET is_active=$2,updated_at=NOW() WHERE id=$1 RETURNING id,vendor_code,vendor_name,is_active`,[body.id,body.isActive]);
    if(!rows.length) return NextResponse.json({error:'Supplier not found.'},{status:404}); return NextResponse.json({vendor:rows[0]}); } catch(e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
