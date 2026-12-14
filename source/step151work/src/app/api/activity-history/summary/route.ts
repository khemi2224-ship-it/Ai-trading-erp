import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function validDate(value: string | null, label: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) throw new Error(`Invalid ${label} date.`);
  return value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('audit', 'view');
    const params = req.nextUrl.searchParams;
    const period = (params.get('period') || 'day').toLowerCase();
    if (!['day', 'week', 'month'].includes(period)) throw new Error('Period must be day, week or month.');
    const dateFrom = validDate(params.get('dateFrom'), 'start');
    const dateTo = validDate(params.get('dateTo'), 'end');
    if (dateFrom && dateTo && dateFrom > dateTo) throw new Error('Start date cannot be after end date.');
    const employee = (params.get('employee') || '').trim().slice(0, 120);
    const module = (params.get('module') || '').trim().slice(0, 80);
    const result = await pool.query(`
      WITH activity AS (
        SELECT a.action_at AS occurred_at, a.user_name AS actor_name, a.entity_type,
          a.action_type, 'BUSINESS'::text AS source
        FROM audit_logs a
        UNION ALL
        SELECT b.occurred_at, b.actor_name, b.entity_type, b.action_type,
          'BUSINESS_EVENT'::text AS source
        FROM business_activity_events b
        UNION ALL
        SELECT e.occurred_at, COALESCE(u.full_name, 'Former / unavailable employee'),
          'AUDIT_EXCEPTION_REVIEW'::text, e.event_type, 'AUDIT_REVIEW'::text
        FROM audit_exception_review_events e LEFT JOIN users u ON u.id=e.actor_user_id
      ), filtered AS (
        SELECT * FROM activity
        WHERE ($1::date IS NULL OR occurred_at >= $1::date)
          AND ($2::date IS NULL OR occurred_at < ($2::date + INTERVAL '1 day'))
          AND ($3='' OR actor_name ILIKE '%' || $3 || '%')
          AND ($4='' OR entity_type ILIKE '%' || $4 || '%')
      )
      SELECT date_trunc($5, occurred_at) AS period_start,
        COUNT(*)::int AS total_events,
        COUNT(*) FILTER (WHERE source='BUSINESS')::int AS legacy_events,
        COUNT(*) FILTER (WHERE source='BUSINESS_EVENT')::int AS business_events,
        COUNT(*) FILTER (WHERE source='AUDIT_REVIEW')::int AS review_events,
        COUNT(DISTINCT actor_name)::int AS active_employees,
        COUNT(*) FILTER (WHERE action_type='INSERT')::int AS inserts,
        COUNT(*) FILTER (WHERE action_type='UPDATE')::int AS updates,
        COUNT(*) FILTER (WHERE action_type='DELETE')::int AS deletes,
        COUNT(*) FILTER (WHERE action_type IN ('APPROVED','REJECTED','RESOLVED'))::int AS review_decisions
      FROM filtered GROUP BY 1 ORDER BY 1 DESC LIMIT 366`,
      [dateFrom, dateTo, employee, module, period]);
    return NextResponse.json({ period, summaries: result.rows, count: result.rows.length,
      filters: { dateFrom, dateTo, employee, module }, readOnly: true,
      note: 'Summaries include only activity records available in audit_logs, business_activity_events and audit_exception_review_events.' },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Activity summary failed.' }, { status });
  }
}

export const GET = withRequestDatabaseMode(GETImpl);
