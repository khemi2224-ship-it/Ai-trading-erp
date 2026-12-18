import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Inventory/accounting reconciliation failed.' }, { status });
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// Compares source-level stock value movement with the net movement posted to
// inventory asset accounts 1200 (saleable) and 1210 (damaged). Non-financial
// stock operations are listed separately and are not falsely treated as errors.
async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('inventory', 'view');
    const p = req.nextUrl.searchParams;
    const from = (p.get('from') || '').trim();
    const to = (p.get('to') || '').trim();
    const sourceType = (p.get('sourceType') || '').trim() || null;
    if ((from && !validDate(from)) || (to && !validDate(to))) throw new Error('Audit dates must be valid YYYY-MM-DD dates.');
    if (from && to && from > to) throw new Error('From date cannot be after To date.');

    const result = await pool.query(`
      WITH stock AS (
        SELECT sl.source_type, sl.source_id,
          MIN(sl.tx_date) AS first_tx_date, MAX(sl.tx_date) AS last_tx_date,
          COUNT(*)::int AS stock_rows,
          SUM(CASE WHEN sl.qty_change > 0 THEN COALESCE(sl.total_cost,0)
                   WHEN sl.qty_change < 0 THEN -COALESCE(sl.total_cost,0) ELSE 0 END)::numeric AS stock_asset_effect,
          SUM(CASE WHEN sl.is_damaged THEN ABS(COALESCE(sl.total_cost,0)) ELSE 0 END)::numeric AS damaged_value,
          SUM(CASE WHEN NOT sl.is_damaged THEN ABS(COALESCE(sl.total_cost,0)) ELSE 0 END)::numeric AS saleable_value
        FROM stock_ledger sl
        WHERE sl.source_type IS NOT NULL
          AND ($1::date IS NULL OR sl.tx_date >= $1::date)
          AND ($2::date IS NULL OR sl.tx_date <= $2::date)
          AND ($3::text IS NULL OR sl.source_type=$3)
        GROUP BY sl.source_type, sl.source_id
      ), journal AS (
        SELECT je.source_type, je.source_id, COUNT(DISTINCT je.id)::int AS journal_count,
          BOOL_OR(je.status='POSTED') AS has_posted_journal,
          BOOL_OR(je.status<>'POSTED') AS has_unposted_journal,
          SUM(CASE WHEN c.code IN ('1200','1210') AND je.status='POSTED'
                   THEN jl.debit-jl.credit ELSE 0 END)::numeric AS inventory_account_effect,
          SUM(CASE WHEN c.code='1200' AND je.status='POSTED' THEN jl.debit-jl.credit ELSE 0 END)::numeric AS saleable_account_effect,
          SUM(CASE WHEN c.code='1210' AND je.status='POSTED' THEN jl.debit-jl.credit ELSE 0 END)::numeric AS damaged_account_effect
        FROM journal_entries je
        JOIN journal_lines jl ON jl.journal_id=je.id
        JOIN chart_of_accounts c ON c.id=jl.gl_account_id
        WHERE c.code IN ('1200','1210')
        GROUP BY je.source_type, je.source_id
      ), combined AS (
        SELECT s.*, COALESCE(j.journal_count,0) AS journal_count,
          COALESCE(j.has_posted_journal,FALSE) AS has_posted_journal,
          COALESCE(j.has_unposted_journal,FALSE) AS has_unposted_journal,
          COALESCE(j.inventory_account_effect,0)::numeric AS inventory_account_effect,
          COALESCE(j.saleable_account_effect,0)::numeric AS saleable_account_effect,
          COALESCE(j.damaged_account_effect,0)::numeric AS damaged_account_effect
        FROM stock s LEFT JOIN journal j ON j.source_type=s.source_type AND j.source_id=s.source_id
      )
      SELECT *, ROUND((stock_asset_effect-inventory_account_effect)::numeric,2) AS difference,
        CASE
          WHEN source_type IN ('OPENING_STOCK','STOCK_ADJUSTMENT','STOCK_TRANSFER') THEN 'NON_JOURNAL_STOCK_OPERATION'
          WHEN source_type IN ('PURCHASE_INVOICE','SALES_INVOICE','SALES_RETURN','PURCHASE_RETURN','DAMAGE_STOCK') AND journal_count>0 AND NOT has_posted_journal THEN 'UNPOSTED_JOURNAL_PRESENT'
          WHEN source_type IN ('PURCHASE_INVOICE','SALES_INVOICE','SALES_RETURN','PURCHASE_RETURN','DAMAGE_STOCK') AND NOT has_posted_journal THEN 'MISSING_POSTED_JOURNAL'
          WHEN source_type IN ('PURCHASE_INVOICE','SALES_INVOICE','SALES_RETURN','PURCHASE_RETURN','DAMAGE_STOCK')
               AND ABS(stock_asset_effect-inventory_account_effect)>0.01 THEN 'VALUE_MISMATCH'
          WHEN has_unposted_journal THEN 'UNPOSTED_JOURNAL_PRESENT'
          ELSE 'RECONCILED'
        END AS status
      FROM combined
      ORDER BY first_tx_date DESC, source_type, source_id
      LIMIT 5000`, [from || null, to || null, sourceType]);

    const rows = result.rows.map((r: any) => ({
      ...r,
      stock_asset_effect: Number(r.stock_asset_effect || 0),
      inventory_account_effect: Number(r.inventory_account_effect || 0),
      saleable_account_effect: Number(r.saleable_account_effect || 0),
      damaged_account_effect: Number(r.damaged_account_effect || 0),
      difference: Number(r.difference || 0),
    }));
    const count = (status: string) => rows.filter((r: any) => r.status === status).length;
    return NextResponse.json({
      reconciliation: rows,
      summary: {
        sourcesReturned: rows.length,
        reconciledCount: count('RECONCILED'),
        missingJournalCount: count('MISSING_POSTED_JOURNAL'),
        valueMismatchCount: count('VALUE_MISMATCH'),
        unpostedJournalCount: count('UNPOSTED_JOURNAL_PRESENT'),
        nonJournalOperationCount: count('NON_JOURNAL_STOCK_OPERATION'),
        limit: 5000,
        truncated: rows.length === 5000,
        comparedAccounts: ['1200', '1210'],
        note: 'Compares stock-ledger signed total_cost with posted net movement in inventory asset accounts. COGS, cash/bank and payable control accounts are outside this endpoint.'
      }
    });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
