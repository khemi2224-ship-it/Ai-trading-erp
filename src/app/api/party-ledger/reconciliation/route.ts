import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function validDate(value: string | null) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('As-of date must use YYYY-MM-DD.');
  const d = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw new Error('As-of date must be a real date.');
  return value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('general-ledger', 'view');
    const asOf = validDate(req.nextUrl.searchParams.get('asOf'));
    const party = (req.nextUrl.searchParams.get('party') || 'BOTH').toUpperCase();
    if (!['BOTH', 'CUSTOMERS', 'VENDORS'].includes(party)) throw new Error('Party filter must be BOTH, CUSTOMERS, or VENDORS.');
    const result = await pool.query(`
      WITH customer_docs AS (
        SELECT si.customer_id AS party_id,
          SUM(GREATEST(0, si.net_amount - si.initial_paid_amount - COALESCE(rt.returned,0) - COALESCE(pa.paid,0)))::numeric AS document_due,
          COUNT(*) FILTER (WHERE si.journal_id IS NULL)::int AS missing_journals
        FROM sales_invoices si
        LEFT JOIN LATERAL (SELECT COALESCE(SUM(sr.total_amount),0) AS returned FROM sales_returns sr WHERE sr.original_invoice_id=si.id AND sr.status='POSTED' AND ($1::date IS NULL OR sr.return_date <= $1::date)) rt ON TRUE
        LEFT JOIN LATERAL (SELECT COALESCE(SUM(a.allocated_amount),0) AS paid FROM customer_payment_allocations a JOIN customer_receipts r ON r.id=a.customer_receipt_id WHERE a.sales_invoice_id=si.id AND a.is_reversed=FALSE AND r.status='POSTED' AND ($1::date IS NULL OR r.receipt_date <= $1::date)) pa ON TRUE
        WHERE si.status='POSTED' AND ($1::date IS NULL OR si.invoice_date <= $1::date)
        GROUP BY si.customer_id
      ), customer_returns AS (
        SELECT customer_id AS party_id, COUNT(*) FILTER (WHERE journal_id IS NULL)::int AS missing_return_journals
        FROM sales_returns WHERE status='POSTED' AND ($1::date IS NULL OR return_date <= $1::date) GROUP BY customer_id
      ), customer_receipt_audit AS (
        SELECT customer_id AS party_id, COUNT(*) FILTER (WHERE journal_id IS NULL)::int AS missing_receipt_journals
        FROM customer_receipts WHERE status='POSTED' AND ($1::date IS NULL OR receipt_date <= $1::date) GROUP BY customer_id
      ), customer_gl AS (
        SELECT jl.party_id, SUM(jl.debit-jl.credit)::numeric AS gl_balance
        FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_id JOIN chart_of_accounts coa ON coa.id=jl.gl_account_id
        WHERE jl.party_type='CUSTOMER' AND coa.code='1100' AND je.status='POSTED' AND ($1::date IS NULL OR je.entry_date <= $1::date)
        GROUP BY jl.party_id
      ), vendor_docs AS (
        SELECT pi.vendor_id AS party_id,
          SUM(GREATEST(0, pi.net_amount - pi.initial_paid_amount - COALESCE(rt.returned,0) - COALESCE(pa.paid,0)))::numeric AS document_due,
          COUNT(*) FILTER (WHERE pi.journal_id IS NULL)::int AS missing_journals
        FROM purchase_invoices pi
        LEFT JOIN LATERAL (SELECT COALESCE(SUM(pr.total_amount),0) AS returned FROM purchase_returns pr WHERE pr.original_purchase_id=pi.id AND pr.status='POSTED' AND ($1::date IS NULL OR pr.return_date <= $1::date)) rt ON TRUE
        LEFT JOIN LATERAL (SELECT COALESCE(SUM(a.allocated_amount),0) AS paid FROM vendor_payment_allocations a JOIN vendor_payments p ON p.id=a.vendor_payment_id WHERE a.purchase_invoice_id=pi.id AND a.is_reversed=FALSE AND p.status='POSTED' AND ($1::date IS NULL OR p.payment_date <= $1::date)) pa ON TRUE
        WHERE pi.status='POSTED' AND ($1::date IS NULL OR pi.purchase_date <= $1::date)
        GROUP BY pi.vendor_id
      ), vendor_returns AS (
        SELECT vendor_id AS party_id, COUNT(*) FILTER (WHERE journal_id IS NULL)::int AS missing_return_journals
        FROM purchase_returns WHERE status='POSTED' AND ($1::date IS NULL OR return_date <= $1::date) GROUP BY vendor_id
      ), vendor_payment_audit AS (
        SELECT vendor_id AS party_id, COUNT(*) FILTER (WHERE journal_id IS NULL)::int AS missing_payment_journals
        FROM vendor_payments WHERE status='POSTED' AND ($1::date IS NULL OR payment_date <= $1::date) GROUP BY vendor_id
      ), vendor_gl AS (
        SELECT jl.party_id, SUM(jl.credit-jl.debit)::numeric AS gl_balance
        FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_id JOIN chart_of_accounts coa ON coa.id=jl.gl_account_id
        WHERE jl.party_type='VENDOR' AND coa.code='2010' AND je.status='POSTED' AND ($1::date IS NULL OR je.entry_date <= $1::date)
        GROUP BY jl.party_id
      )
      SELECT 'CUSTOMER' AS party_type,c.id AS party_id,c.customer_code AS party_code,c.customer_name AS party_name,
        c.opening_balance::numeric AS opening_balance,COALESCE(d.document_due,0)::numeric AS document_due,
        (c.opening_balance+COALESCE(d.document_due,0))::numeric AS subledger_balance,COALESCE(g.gl_balance,0)::numeric AS gl_balance,
        (c.opening_balance+COALESCE(d.document_due,0)-COALESCE(g.gl_balance,0))::numeric AS difference,
        (COALESCE(d.missing_journals,0)+COALESCE(r.missing_return_journals,0)+COALESCE(p.missing_receipt_journals,0))::int AS missing_journal_count
      FROM customers c LEFT JOIN customer_docs d ON d.party_id=c.id LEFT JOIN customer_returns r ON r.party_id=c.id LEFT JOIN customer_receipt_audit p ON p.party_id=c.id LEFT JOIN customer_gl g ON g.party_id=c.id
      WHERE ($2='BOTH' OR $2='CUSTOMERS') AND (c.opening_balance<>0 OR d.party_id IS NOT NULL OR g.party_id IS NOT NULL OR r.party_id IS NOT NULL OR p.party_id IS NOT NULL)
      UNION ALL
      SELECT 'VENDOR',v.id,v.vendor_code,v.vendor_name,v.opening_balance::numeric,COALESCE(d.document_due,0)::numeric,
        (v.opening_balance+COALESCE(d.document_due,0))::numeric,COALESCE(g.gl_balance,0)::numeric,
        (v.opening_balance+COALESCE(d.document_due,0)-COALESCE(g.gl_balance,0))::numeric,
        (COALESCE(d.missing_journals,0)+COALESCE(r.missing_return_journals,0)+COALESCE(p.missing_payment_journals,0))::int
      FROM vendors v LEFT JOIN vendor_docs d ON d.party_id=v.id LEFT JOIN vendor_returns r ON r.party_id=v.id LEFT JOIN vendor_payment_audit p ON p.party_id=v.id LEFT JOIN vendor_gl g ON g.party_id=v.id
      WHERE ($2='BOTH' OR $2='VENDORS') AND (v.opening_balance<>0 OR d.party_id IS NOT NULL OR g.party_id IS NOT NULL OR r.party_id IS NOT NULL OR p.party_id IS NOT NULL)
      ORDER BY party_type,party_name LIMIT 2000
    `, [asOf, party]);
    const rows = result.rows.map((r: any) => {
      const difference = Number(Number(r.difference).toFixed(2));
      const issues: string[] = [];
      if (Math.abs(difference) >= 0.01) issues.push('PARTY_GL_MISMATCH');
      if (Number(r.missing_journal_count) > 0) issues.push('SOURCE_WITHOUT_JOURNAL');
      if (Number(r.opening_balance) !== 0) issues.push('OPENING_BALANCE_REVIEW');
      return { ...r, opening_balance: Number(r.opening_balance), document_due: Number(r.document_due), subledger_balance: Number(r.subledger_balance), gl_balance: Number(r.gl_balance), difference, missing_journal_count: Number(r.missing_journal_count), issues };
    });
    const summary = rows.reduce((s: any, r: any) => ({
      partyCount: s.partyCount + 1,
      mismatchCount: s.mismatchCount + (r.issues.includes('PARTY_GL_MISMATCH') ? 1 : 0),
      sourceWithoutJournalCount: s.sourceWithoutJournalCount + r.missing_journal_count,
      openingBalanceReviewCount: s.openingBalanceReviewCount + (r.issues.includes('OPENING_BALANCE_REVIEW') ? 1 : 0),
      totalSubledgerBalance: Number((s.totalSubledgerBalance + r.subledger_balance).toFixed(2)),
      totalGlBalance: Number((s.totalGlBalance + r.gl_balance).toFixed(2)),
      totalDifference: Number((s.totalDifference + r.difference).toFixed(2)),
    }), { partyCount: 0, mismatchCount: 0, sourceWithoutJournalCount: 0, openingBalanceReviewCount: 0, totalSubledgerBalance: 0, totalGlBalance: 0, totalDifference: 0 });
    return NextResponse.json({ asOf, party, rows, summary, controlAccounts: { customerReceivables: '1100', vendorPayables: '2010' }, readOnly: true });
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to reconcile Customer and Vendor ledgers.' }, { status });
  }
}

export const GET = withRequestDatabaseMode(GETImpl);
