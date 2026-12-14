import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

const CHECK_CODES = new Set([
  'CUSTOMER_ALLOCATION_PARTY_MISMATCH','VENDOR_ALLOCATION_PARTY_MISMATCH',
  'SALES_RETURN_CUSTOMER_MISMATCH','PURCHASE_RETURN_VENDOR_MISMATCH',
  'RECEIPT_ALLOCATION_OVER_LIMIT','VENDOR_PAYMENT_ALLOCATION_OVER_LIMIT',
  'SALES_INVOICE_PAID_OVER_NET','PURCHASE_INVOICE_PAID_OVER_NET',
  'POSTED_SALES_RETURN_NO_JOURNAL','POSTED_PURCHASE_RETURN_NO_JOURNAL',
  'POSTED_RECEIPT_NO_JOURNAL','POSTED_VENDOR_PAYMENT_NO_JOURNAL'
]);
const STATUSES = new Set(['PENDING','APPROVED','REJECTED','RESOLVED']);
function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Audit review request failed.' }, { status });
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('audit', 'view');
    const p = req.nextUrl.searchParams;
    const historyId = p.get('historyId');
    if (historyId) {
      if (!/^[0-9a-f-]{36}$/i.test(historyId)) throw new Error('Valid review ID is required.');
      const history = await pool.query(`
        SELECT e.id,e.event_type,e.occurred_at,e.before_state,e.after_state,u.full_name AS actor_name
        FROM audit_exception_review_events e
        JOIN users u ON u.id=e.actor_user_id
        WHERE e.review_id=$1
        ORDER BY e.occurred_at DESC,e.id DESC
        LIMIT 200`, [historyId]);
      return NextResponse.json({ history: history.rows, readOnly: true, appendOnly: true });
    }
    const status = (p.get('status') || 'PENDING').toUpperCase();
    if (status !== 'ALL' && !STATUSES.has(status)) throw new Error('Invalid review status.');
    const limit = Math.min(Math.max(Number(p.get('limit') || 100), 1), 500);
    const result = await pool.query(`
      SELECT r.id,r.check_code,r.source_record_id,r.document_number,r.severity,r.snapshot,r.status,
        r.submitted_at,r.reviewed_at,r.decision_note,
        s.full_name AS submitted_by_name,rv.full_name AS reviewed_by_name
      FROM audit_exception_reviews r
      JOIN users s ON s.id=r.submitted_by
      LEFT JOIN users rv ON rv.id=r.reviewed_by
      WHERE ($1='ALL' OR r.status=$1)
      ORDER BY CASE r.status WHEN 'PENDING' THEN 0 ELSE 1 END,r.submitted_at DESC
      LIMIT $2`, [status, limit]);
    return NextResponse.json({ reviews: result.rows, limit, readOnly: true });
  } catch (e) { return fail(e); }
}

// Submit a finding snapshot for independent review. It does not repair the source record.
async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('audit', 'create');
    const body = await req.json();
    const checkCode = String(body.checkCode || '').trim().toUpperCase();
    const sourceRecordId = String(body.sourceRecordId || '').trim();
    const documentNumber = body.documentNumber == null ? null : String(body.documentNumber).slice(0,200);
    const severity = String(body.severity || 'WARNING').toUpperCase();
    const snapshot = body.snapshot ?? {};
    if (!CHECK_CODES.has(checkCode)) throw new Error('Unknown audit check code.');
    if (!sourceRecordId || sourceRecordId.length > 200) throw new Error('A valid source record ID is required.');
    if (!['INFO','WARNING','CRITICAL'].includes(severity)) throw new Error('Invalid severity.');
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) || JSON.stringify(snapshot).length > 20000) throw new Error('Snapshot must be a JSON object up to 20 KB.');
    const result = await pool.query(`
      INSERT INTO audit_exception_reviews(check_code,source_record_id,document_number,severity,snapshot,submitted_by)
      VALUES($1,$2,$3,$4,$5::jsonb,$6)
      ON CONFLICT (check_code,source_record_id) WHERE status='PENDING' DO NOTHING
      RETURNING id,check_code,source_record_id,document_number,severity,snapshot,status,submitted_at`,
      [checkCode,sourceRecordId,documentNumber,severity,JSON.stringify(snapshot),user.userId]);
    if (!result.rowCount) return NextResponse.json({ error: 'Could not create review case.' }, { status: 409 });
    return NextResponse.json({ review: result.rows[0], sourceRecordChanged: false }, { status: 201 });
  } catch (e) { return fail(e); }
}

// Approve/reject a case; the reviewer must be different from its submitter.
async function PATCHImpl(req: NextRequest) {
  const client = await pool.connect();
  try {
    const user = await requirePermission('audit', 'approve');
    const body = await req.json();
    const id = String(body.id || '').trim();
    const decision = String(body.decision || '').toUpperCase();
    const note = body.note == null ? null : String(body.note).trim().slice(0,2000);
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Valid review ID is required.');
    if (!['APPROVED','REJECTED','RESOLVED'].includes(decision)) throw new Error('Decision must be APPROVED, REJECTED or RESOLVED.');
    if (decision === 'REJECTED' && !note) throw new Error('A reason is required when rejecting a case.');
    await client.query('BEGIN');
    const result = decision === 'RESOLVED'
      ? await client.query(`UPDATE audit_exception_reviews SET status='RESOLVED',resolved_by=$1,resolved_at=NOW() WHERE id=$2 AND status='APPROVED' RETURNING id,check_code,source_record_id,status,reviewed_at,resolved_at,decision_note`, [user.userId,id])
      : await client.query(`UPDATE audit_exception_reviews SET status=$1,reviewed_by=$2,reviewed_at=NOW(),decision_note=$3 WHERE id=$4 AND status='PENDING' AND submitted_by<>$2 RETURNING id,check_code,source_record_id,status,reviewed_at,decision_note`, [decision,user.userId,note,id]);
    if (!result.rowCount) {
      const existing = await client.query('SELECT submitted_by,status FROM audit_exception_reviews WHERE id=$1',[id]);
      await client.query('ROLLBACK');
      if (!existing.rowCount) return NextResponse.json({ error: 'Review case not found.' }, { status: 404 });
      if (decision !== 'RESOLVED' && existing.rows[0].submitted_by === user.userId) return NextResponse.json({ error: 'Four-eyes rule: submitter cannot approve or reject their own case.' }, { status: 403 });
      return NextResponse.json({ error: 'Only PENDING cases can be reviewed.' }, { status: 409 });
    }
    await client.query('COMMIT');
    return NextResponse.json({ review: result.rows[0], sourceRecordChanged: false });
  } catch (e) { await client.query('ROLLBACK').catch(()=>{}); return fail(e); }
  finally { client.release(); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
