import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Vehicle request failed.' }, { status });
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('vehicles', 'view');
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const { rows } = await pool.query(
      `SELECT id, registration_number, vehicle_name, driver_name, driver_contact, is_active, created_at
       FROM vehicles
       WHERE ($1 = '' OR registration_number ILIKE '%' || $1 || '%'
         OR vehicle_name ILIKE '%' || $1 || '%' OR driver_name ILIKE '%' || $1 || '%'
         OR COALESCE(driver_contact, '') ILIKE '%' || $1 || '%')
       ORDER BY registration_number`, [q]
    );
    return NextResponse.json({ vehicles: rows });
  } catch (error) { return fail(error); }
}

async function POSTImpl(req: NextRequest) {
  try {
    await requirePermission('vehicles', 'create');
    const body = await req.json();
    const registration = String(body.registrationNumber || '').trim().toUpperCase();
    const vehicleName = String(body.vehicleName || '').trim();
    const driverName = String(body.driverName || '').trim();
    const driverContact = String(body.driverContact || '').trim() || null;
    if (!registration || !vehicleName || !driverName) throw new Error('Registration number, vehicle name and driver name are required.');
    const { rows } = await pool.query(
      `INSERT INTO vehicles(registration_number, vehicle_name, driver_name, driver_contact)
       VALUES($1,$2,$3,$4)
       RETURNING id, registration_number, vehicle_name, driver_name, driver_contact, is_active, created_at`,
      [registration, vehicleName, driverName, driverContact]
    );
    return NextResponse.json({ vehicle: rows[0] }, { status: 201 });
  } catch (error) { return fail(error); }
}

async function PATCHImpl(req: NextRequest) {
  try {
    await requirePermission('vehicles', 'edit');
    const body = await req.json();
    if (!body.id || typeof body.isActive !== 'boolean') throw new Error('Vehicle ID and active status are required.');
    const { rows } = await pool.query(
      `UPDATE vehicles SET is_active=$2 WHERE id=$1
       RETURNING id, registration_number, vehicle_name, driver_name, is_active`,
      [body.id, body.isActive]
    );
    if (!rows.length) return NextResponse.json({ error: 'Vehicle not found.' }, { status: 404 });
    return NextResponse.json({ vehicle: rows[0] });
  } catch (error) { return fail(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
