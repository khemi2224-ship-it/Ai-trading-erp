import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function validDate(value: string | null, field: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${field} must use YYYY-MM-DD.`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw new Error(`${field} must be a real date.`);
  return value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('cash-bank', 'view');
    const asOf = validDate(req.nextUrl.searchParams.get('asOf'), 'As-of date');
    const accountId = req.nextUrl.searchParams.get('accountId');
    const accounts = await pool.query(`
      WITH movement AS (
        SELECT t.cash_bank_account_id,
          COALESCE(SUM(CASE WHEN t.tx_type IN ('CASH_RECEIPT','BANK_RECEIPT','BANK_TRANSFER_IN') THEN t.amount
                            WHEN t.tx_type IN ('CASH_PAYMENT','BANK_PAYMENT','BANK_TRANSFER_OUT') THEN -t.amount ELSE 0 END),0)::numeric AS net_movement,
          COUNT(*)::int AS transaction_count,
          COUNT(*) FILTER (WHERE t.journal_id IS NULL)::int AS missing_journal_count
        FROM cash_bank_transactions t
        WHERE ($1::date IS NULL OR t.tx_date <= $1::date)
        GROUP BY t.cash_bank_account_id
      ), transaction_audit AS (
        SELECT t.id,t.cash_bank_account_id,t.journal_id,
          CASE WHEN t.tx_type IN ('CASH_RECEIPT','BANK_RECEIPT','BANK_TRANSFER_IN') THEN t.amount
               WHEN t.tx_type IN ('CASH_PAYMENT','BANK_PAYMENT','BANK_TRANSFER_OUT') THEN -t.amount
               ELSE NULL END::numeric AS expected_signed,
          je.status AS journal_status,
          COUNT(jl.id) FILTER (WHERE je.status='POSTED')::int AS matching_cash_line_count,
          COALESCE(SUM(CASE WHEN je.status='POSTED' THEN jl.debit-jl.credit ELSE 0 END),0)::numeric AS journal_cash_signed
        FROM cash_bank_transactions t
        LEFT JOIN cash_bank_accounts ca ON ca.id=t.cash_bank_account_id
        LEFT JOIN journal_entries je ON je.id=t.journal_id
        LEFT JOIN journal_lines jl ON jl.journal_id=je.id AND jl.gl_account_id=ca.gl_account_id
        WHERE ($1::date IS NULL OR t.tx_date <= $1::date)
        GROUP BY t.id,t.cash_bank_account_id,t.journal_id,t.tx_type,t.amount,je.status
      ), transaction_audit_totals AS (
        SELECT cash_bank_account_id,
          COUNT(*) FILTER (WHERE journal_id IS NULL)::int AS missing_journal_count,
          COUNT(*) FILTER (WHERE journal_id IS NOT NULL AND journal_status IS DISTINCT FROM 'POSTED')::int AS non_posted_journal_count,
          COUNT(*) FILTER (WHERE journal_status='POSTED' AND matching_cash_line_count=0)::int AS missing_cash_gl_line_count,
          COUNT(*) FILTER (WHERE journal_status='POSTED' AND matching_cash_line_count>0 AND
            (expected_signed IS NULL OR ABS(journal_cash_signed-expected_signed)>=0.01))::int AS cash_journal_mismatch_count,
          COUNT(*) FILTER (WHERE expected_signed IS NULL)::int AS unknown_transaction_type_count
        FROM transaction_audit GROUP BY cash_bank_account_id
      ), gl AS (
        SELECT c.id AS account_id,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.debit-jl.credit ELSE 0 END),0)::numeric AS gl_balance,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.debit ELSE 0 END),0)::numeric AS gl_debit,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.credit ELSE 0 END),0)::numeric AS gl_credit
        FROM cash_bank_accounts c
        LEFT JOIN journal_lines jl ON jl.gl_account_id=c.gl_account_id
        LEFT JOIN journal_entries je ON je.id=jl.journal_id AND je.status='POSTED'
          AND ($1::date IS NULL OR je.entry_date <= $1::date)
        GROUP BY c.id
      )
      SELECT c.id,c.account_name,c.account_type,c.gl_account_id,coa.code AS gl_code,coa.name AS gl_name,
        c.opening_balance,c.current_balance,
        COALESCE(m.net_movement,0)::numeric AS net_movement,
        (c.opening_balance+COALESCE(m.net_movement,0))::numeric AS calculated_book_balance,
        COALESCE(g.gl_balance,0)::numeric AS gl_balance,
        COALESCE(m.transaction_count,0)::int AS transaction_count,
        COALESCE(m.missing_journal_count,0)::int AS missing_journal_count,
        COALESCE(a.non_posted_journal_count,0)::int AS non_posted_journal_count,
        COALESCE(a.missing_cash_gl_line_count,0)::int AS missing_cash_gl_line_count,
        COALESCE(a.cash_journal_mismatch_count,0)::int AS cash_journal_mismatch_count,
        COALESCE(a.unknown_transaction_type_count,0)::int AS unknown_transaction_type_count,
        COALESCE(g.gl_debit,0)::numeric AS gl_debit,COALESCE(g.gl_credit,0)::numeric AS gl_credit
      FROM cash_bank_accounts c JOIN chart_of_accounts coa ON coa.id=c.gl_account_id
      LEFT JOIN movement m ON m.cash_bank_account_id=c.id
      LEFT JOIN transaction_audit_totals a ON a.cash_bank_account_id=c.id
      LEFT JOIN gl g ON g.account_id=c.id
      WHERE ($2::uuid IS NULL OR c.id=$2::uuid)
      ORDER BY c.account_type,c.account_name LIMIT 500
    `, [asOf, accountId || null]);
    if (accountId && !accounts.rowCount) throw new Error('Selected Cash/Bank account was not found.');
    const rows = accounts.rows.map((r: any) => {
      const calculated = Number(r.calculated_book_balance);
      const stored = Number(r.current_balance);
      const gl = Number(r.gl_balance);
      const bookGlDifference = Number((calculated - gl).toFixed(2));
      const storedBookDifference = Number((stored - calculated).toFixed(2));
      const issues: string[] = [];
      if (!asOf && Math.abs(storedBookDifference) >= 0.01) issues.push('STORED_BALANCE_MISMATCH');
      if (Math.abs(bookGlDifference) >= 0.01) issues.push('BOOK_GL_MISMATCH');
      if (Number(r.missing_journal_count) > 0) issues.push('TRANSACTIONS_WITHOUT_JOURNAL');
      if (Number(r.non_posted_journal_count) > 0) issues.push('TRANSACTION_JOURNAL_NOT_POSTED');
      if (Number(r.missing_cash_gl_line_count) > 0) issues.push('TRANSACTION_JOURNAL_MISSING_CASH_ACCOUNT_LINE');
      if (Number(r.cash_journal_mismatch_count) > 0) issues.push('TRANSACTION_JOURNAL_AMOUNT_OR_SIDE_MISMATCH');
      if (Number(r.unknown_transaction_type_count) > 0) issues.push('UNKNOWN_CASH_BANK_TRANSACTION_TYPE');
      return { ...r, opening_balance: Number(r.opening_balance), current_balance: stored,
        net_movement: Number(r.net_movement), calculated_book_balance: calculated,
        gl_balance: gl, gl_debit: Number(r.gl_debit), gl_credit: Number(r.gl_credit),
        book_gl_difference: bookGlDifference, stored_book_difference: storedBookDifference, issues };
    });
    const summary = rows.reduce((s: any, r: any) => ({
      accountCount: s.accountCount + 1,
      bookGlMismatchCount: s.bookGlMismatchCount + (r.issues.includes('BOOK_GL_MISMATCH') ? 1 : 0),
      storedBalanceMismatchCount: s.storedBalanceMismatchCount + (r.issues.includes('STORED_BALANCE_MISMATCH') ? 1 : 0),
      transactionsWithoutJournal: s.transactionsWithoutJournal + r.missing_journal_count,
      transactionsWithNonPostedJournal: s.transactionsWithNonPostedJournal + Number(r.non_posted_journal_count),
      transactionsMissingCashGlLine: s.transactionsMissingCashGlLine + Number(r.missing_cash_gl_line_count),
      transactionJournalMismatches: s.transactionJournalMismatches + Number(r.cash_journal_mismatch_count),
      unknownTransactionTypes: s.unknownTransactionTypes + Number(r.unknown_transaction_type_count),
      totalBookBalance: Number((s.totalBookBalance + r.calculated_book_balance).toFixed(2)),
      totalGlBalance: Number((s.totalGlBalance + r.gl_balance).toFixed(2)),
    }), { accountCount: 0, bookGlMismatchCount: 0, storedBalanceMismatchCount: 0, transactionsWithoutJournal: 0,
      transactionsWithNonPostedJournal: 0, transactionsMissingCashGlLine: 0, transactionJournalMismatches: 0,
      unknownTransactionTypes: 0, totalBookBalance: 0, totalGlBalance: 0 });
    return NextResponse.json({ asOf, accounts: rows, summary, readOnly: true });
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to reconcile Cash & Bank balances.' }, { status });
  }
}

export const GET = withRequestDatabaseMode(GETImpl);
