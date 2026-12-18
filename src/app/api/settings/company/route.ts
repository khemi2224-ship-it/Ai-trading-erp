import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Settings request failed.' }, { status });
}
async function GETImpl() {
  try {
    await requirePermission('settings', 'view');
    const { rows } = await pool.query(`SELECT software_name, company_name, address, phone, email, currency_code, default_language FROM company_settings WHERE id=1`);
    return NextResponse.json({ settings: rows[0] || null });
  } catch (error) { return fail(error); }
}
async function PATCHImpl(req: NextRequest) {
  try {
    await requirePermission('settings', 'edit');
    const b = await req.json();
    const softwareName = String(b.softwareName || '').trim();
    const companyName = String(b.companyName || '').trim();
    const address = String(b.address || '').trim();
    const phone = String(b.phone || '').trim();
    const email = String(b.email || '').trim();
    const currencyCode = String(b.currencyCode || 'PKR').trim().toUpperCase();
    const defaultLanguage = b.defaultLanguage === 'ur' ? 'ur' : 'en';
    if (!softwareName || softwareName.length > 120 || !companyName || companyName.length > 200) throw new Error('Software name and company name are required (maximum 120/200 characters).');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    if (!/^[A-Z]{3,10}$/.test(currencyCode)) throw new Error('Currency code must contain 3 to 10 letters.');
    const { rows } = await pool.query(`UPDATE company_settings SET software_name=$1, company_name=$2, address=$3, phone=$4, email=$5, currency_code=$6, default_language=$7, updated_at=NOW() WHERE id=1 RETURNING software_name, company_name, address, phone, email, currency_code, default_language`, [softwareName, companyName, address || null, phone || null, email || null, currencyCode, defaultLanguage]);
    return NextResponse.json({ settings: rows[0] });
  } catch (error) { return fail(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
