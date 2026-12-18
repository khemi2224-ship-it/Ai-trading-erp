import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { csvCell } from '@/lib/csv';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Activity history request failed.' }, { status });
}
function validDate(value: string | null, label: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Invalid ${label} date.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`Invalid ${label} date.`);
  return value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('audit', 'view');
    const params = req.nextUrl.searchParams;
    const source = (params.get('source') || 'ALL').toUpperCase();
    if (!['ALL', 'BUSINESS', 'BUSINESS_EVENT', 'AUDIT_REVIEW'].includes(source)) throw new Error('Invalid activity source filter.');
    const q = (params.get('q') || '').trim().slice(0, 120);
    const employee = (params.get('employee') || '').trim().slice(0, 120);
    const module = (params.get('module') || '').trim().slice(0, 80);
    const action = (params.get('action') || '').trim().slice(0, 30);
    const dateFrom = validDate(params.get('dateFrom'), 'start');
    const dateTo = validDate(params.get('dateTo'), 'end');
    if (dateFrom && dateTo && dateFrom > dateTo) throw new Error('Start date cannot be after end date.');
    const format = (params.get('format') || '').toLowerCase();
    if (format && !['csv', 'json'].includes(format)) throw new Error('Export format must be CSV or JSON.');
    const requestedLimit = Number(params.get('limit') || 250);
    const limit = Math.min(Math.max(Number.isFinite(requestedLimit) ? requestedLimit : 250, 1), format ? 10000 : 500);
    const result = await pool.query(`
      SELECT * FROM (
        SELECT a.id::text AS event_id, 'BUSINESS'::text AS source,
          a.action_at AS occurred_at, a.user_id::text AS actor_id,
          a.user_name AS actor_name, a.entity_type AS entity_type,
          a.entity_id::text AS entity_id, a.action_type AS action_type,
          a.reason AS reason, a.old_value AS before_state, a.new_value AS after_state
        FROM audit_logs a
        UNION ALL
        SELECT ('business-' || b.id::text) AS event_id, 'BUSINESS_EVENT'::text AS source,
          b.occurred_at, b.actor_user_id::text AS actor_id, b.actor_name, b.entity_type,
          b.entity_id, b.action_type, NULL::text AS reason, b.before_state, b.after_state
        FROM business_activity_events b
        UNION ALL
        SELECT ('review-' || e.id::text) AS event_id, 'AUDIT_REVIEW'::text AS source,
          e.occurred_at, e.actor_user_id::text AS actor_id,
          COALESCE(u.full_name, 'Former / unavailable employee') AS actor_name,
          'AUDIT_EXCEPTION_REVIEW'::text AS entity_type,
          e.review_id::text AS entity_id, e.event_type AS action_type, NULL::text AS reason,
          e.before_state, e.after_state
        FROM audit_exception_review_events e
        LEFT JOIN users u ON u.id=e.actor_user_id
      ) activity
      WHERE ($1='ALL' OR activity.source=$1)
        AND ($2='' OR activity.actor_name ILIKE '%' || $2 || '%'
          OR activity.entity_type ILIKE '%' || $2 || '%'
          OR activity.action_type ILIKE '%' || $2 || '%'
          OR COALESCE(activity.entity_id,'') ILIKE '%' || $2 || '%'
          OR COALESCE(activity.reason,'') ILIKE '%' || $2 || '%')
        AND ($3='' OR activity.actor_name ILIKE '%' || $3 || '%')
        AND ($4='' OR activity.entity_type ILIKE '%' || $4 || '%')
        AND ($5='' OR activity.action_type ILIKE '%' || $5 || '%')
        AND ($6::date IS NULL OR activity.occurred_at >= $6::date)
        AND ($7::date IS NULL OR activity.occurred_at < ($7::date + INTERVAL '1 day'))
      ORDER BY activity.occurred_at DESC, activity.event_id DESC
      LIMIT $8`, [source, q, employee, module, action, dateFrom, dateTo, limit]);

    if (format === 'json') {
      return new NextResponse(JSON.stringify({ activities: result.rows, count: result.rows.length, limit, filters: { source, q, employee, module, action, dateFrom, dateTo }, readOnly: true }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="ai-trading-activity-history.json"', 'Cache-Control': 'no-store' }
      });
    }
    if (format === 'csv') {
      const columns = ['occurred_at','actor_name','source','entity_type','entity_id','action_type','reason','before_state','after_state'];
      const lines = [columns.join(','), ...result.rows.map(row => columns.map(key => csvCell(row[key])).join(','))];
      return new NextResponse(`\uFEFF${lines.join('\r\n')}`, {
        headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ai-trading-activity-history.csv"', 'Cache-Control': 'no-store' }
      });
    }
    return NextResponse.json({ activities: result.rows, limit, source, readOnly: true,
      filters: { q, employee, module, action, dateFrom, dateTo },
      coverage: { legacyBusiness: 'Pre-existing audit_logs entries.', businessEvents: 'Database triggers capture INSERT, UPDATE and DELETE on operational masters, documents, inventory, cash/bank and accounting tables after migration 044.', auditReview: 'Append-only audit exception review events.' } });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
