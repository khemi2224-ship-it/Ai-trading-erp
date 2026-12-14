import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { assertTestDatabaseIsolated, DatabaseMode } from '@/lib/db';
import { resolveRequestDatabaseMode, setDatabaseModeCookie } from '@/lib/database-mode-session';

/** Control-plane endpoint: always uses LIVE authentication and never gets wrapped. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  if (user.roleCode !== 'SUPER_ADMIN') return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  try {
    let testModeAvailable = false;
    try { assertTestDatabaseIsolated(); testModeAvailable = true; } catch { /* Test Mode stays unavailable until a distinct database is configured. */ }
    return NextResponse.json({ mode: await resolveRequestDatabaseMode(), testModeAvailable, ownerPreviewMode: process.env.OWNER_PREVIEW_MODE === '1' });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to resolve database mode.' }, { status: 409 });
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  if (user.roleCode !== 'SUPER_ADMIN') return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
  let mode: DatabaseMode;
  try {
    const body = await request.json();
    if (body?.mode !== 'LIVE' && body?.mode !== 'TEST') {
      return NextResponse.json({ error: 'Mode must be LIVE or TEST.' }, { status: 400 });
    }
    mode = body.mode;
    if (process.env.OWNER_PREVIEW_MODE === '1' && mode === 'LIVE') {
      return NextResponse.json({ error: 'LIVE mode is locked during Owner Preview.' }, { status: 403 });
    }
    await setDatabaseModeCookie(mode);
    return NextResponse.json({ mode, message: mode === 'TEST' ? 'Test Mode selected for this browser session.' : 'Live Mode selected.' });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to change database mode.' }, { status: 409 });
  }
}
