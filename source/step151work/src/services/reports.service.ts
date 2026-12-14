import { pool } from '@/lib/db';

function validDate(value: string | null, field: string): string {
  // Date.parse alone normalizes impossible dates (for example, February 31).
  // Round-trip the UTC calendar components so only real YYYY-MM-DD dates pass.
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${field} must be a valid date in YYYY-MM-DD format.`);
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error(`${field} must be a valid date in YYYY-MM-DD format.`);
  }
  return value;
}

export async function getDsrReport(dateValue: string | null, orderBookerId?: string | null) {
  const date = validDate(dateValue, 'date');
  const params: (string | null)[] = [date, orderBookerId || null];
  const { rows } = await pool.query(
    `WITH invoice_totals AS (
       SELECT si.id, si.customer_id, si.order_booker_id,
              CASE WHEN si.invoice_date = $1::date THEN si.gross_amount::numeric ELSE 0::numeric END AS sale_amount,
              CASE WHEN si.invoice_date = $1::date THEN si.manual_discount::numeric ELSE 0::numeric END AS discount_amount
       FROM sales_invoices si
       WHERE si.status = 'POSTED'
         AND ($2::uuid IS NULL OR si.order_booker_id = $2::uuid)
         AND (
           si.invoice_date = $1::date
           OR EXISTS (SELECT 1 FROM sales_returns sr
                      WHERE sr.original_invoice_id = si.id AND sr.status = 'POSTED' AND sr.return_date = $1::date)
           OR EXISTS (SELECT 1 FROM damage_stock_entries de
                      WHERE de.original_invoice_id = si.id AND de.status = 'POSTED' AND de.damage_date = $1::date)
           OR EXISTS (SELECT 1 FROM salesman_settlement_lines ssl
                      JOIN salesman_settlements ss ON ss.id = ssl.settlement_id
                      WHERE ssl.sales_invoice_id = si.id
                        AND (ssl.returned_goods_val > 0 OR ssl.damaged_goods_val > 0)
                        AND ss.status = 'APPROVED' AND ss.dispatch_date = $1::date)
         )
     ),
     return_totals AS (
       SELECT return_rows.original_invoice_id, SUM(return_rows.return_amount)::numeric AS return_amount
       FROM (
         SELECT sr.original_invoice_id, sr.total_amount AS return_amount
         FROM sales_returns sr
         WHERE sr.status = 'POSTED' AND sr.return_date = $1::date
         UNION ALL
         SELECT ssl.sales_invoice_id AS original_invoice_id, ssl.returned_goods_val AS return_amount
         FROM salesman_settlement_lines ssl
         JOIN salesman_settlements ss ON ss.id = ssl.settlement_id
         WHERE ss.status = 'APPROVED' AND ss.dispatch_date = $1::date AND ssl.returned_goods_val > 0
       ) return_rows
       GROUP BY return_rows.original_invoice_id
     ),
     damage_totals AS (
       SELECT damage_rows.original_invoice_id, SUM(damage_rows.damage_amount)::numeric AS damage_amount
       FROM (
         SELECT de.original_invoice_id, de.total_amount AS damage_amount
         FROM damage_stock_entries de
         WHERE de.status = 'POSTED' AND de.damage_date = $1::date AND de.original_invoice_id IS NOT NULL
         UNION ALL
         SELECT ssl.sales_invoice_id AS original_invoice_id, ssl.damaged_goods_val AS damage_amount
         FROM salesman_settlement_lines ssl
         JOIN salesman_settlements ss ON ss.id = ssl.settlement_id
         WHERE ss.status = 'APPROVED' AND ss.dispatch_date = $1::date AND ssl.damaged_goods_val > 0
       ) damage_rows
       GROUP BY damage_rows.original_invoice_id
     )
     SELECT ob.id AS order_booker_id, COALESCE(ob.full_name, 'Unassigned') AS order_booker,
            c.id AS customer_id, c.customer_code, c.customer_name,
            SUM(i.sale_amount)::numeric(15,2) AS sale,
            SUM(COALESCE(r.return_amount,0))::numeric(15,2) AS return_stock,
            SUM(COALESCE(d.damage_amount,0))::numeric(15,2) AS damage_item,
            SUM(i.discount_amount)::numeric(15,2) AS discount,
            (SUM(i.sale_amount)-SUM(COALESCE(r.return_amount,0))-SUM(COALESCE(d.damage_amount,0))-SUM(i.discount_amount))::numeric(15,2) AS net_total
     FROM invoice_totals i
     JOIN customers c ON c.id=i.customer_id
     LEFT JOIN order_bookers ob ON ob.id=i.order_booker_id
     LEFT JOIN return_totals r ON r.original_invoice_id=i.id
     LEFT JOIN damage_totals d ON d.original_invoice_id=i.id
     GROUP BY ob.id, ob.full_name, c.id, c.customer_code, c.customer_name
     ORDER BY ob.full_name NULLS FIRST, c.customer_name`, params
  );
  return { date, rows };
}

export async function getAgeingReport(asOfValue: string | null, party: 'CUSTOMER' | 'VENDOR') {
  const asOf = validDate(asOfValue, 'asOf');
  if (party === 'CUSTOMER') {
    const { rows } = await pool.query(
      `SELECT c.id AS party_id,c.customer_code AS party_code,c.customer_name AS party_name,
              si.id AS invoice_id,si.invoice_number AS document_number,si.invoice_date,
              GREATEST(0,($1::date-si.invoice_date))::int AS age_days,
              GREATEST(0, si.net_amount - si.initial_paid_amount - COALESCE(rt.credited_by_as_of,0) - COALESCE(pa.paid_by_as_of,0))::numeric(15,2) AS due_amount,
              lp.last_payment_date
       FROM sales_invoices si JOIN customers c ON c.id=si.customer_id
       LEFT JOIN LATERAL (
         SELECT MAX(cr.receipt_date) AS last_payment_date
         FROM customer_payment_allocations a JOIN customer_receipts cr ON cr.id=a.customer_receipt_id
         WHERE a.sales_invoice_id=si.id AND a.is_reversed=FALSE AND cr.status='POSTED' AND cr.receipt_date <= $1::date
       ) lp ON TRUE
       LEFT JOIN LATERAL (
         SELECT COALESCE(SUM(sr.total_amount),0) AS credited_by_as_of
         FROM sales_returns sr WHERE sr.original_invoice_id=si.id AND sr.status='POSTED' AND sr.return_date <= $1::date
       ) rt ON TRUE
       LEFT JOIN LATERAL (
         SELECT COALESCE(SUM(a.allocated_amount),0) AS paid_by_as_of
         FROM customer_payment_allocations a
         JOIN customer_receipts cr ON cr.id=a.customer_receipt_id
         WHERE a.sales_invoice_id=si.id AND a.is_reversed=FALSE
           AND cr.status='POSTED' AND cr.receipt_date <= $1::date
       ) pa ON TRUE
       WHERE si.status='POSTED' AND si.invoice_date <= $1::date
         AND (si.net_amount-si.initial_paid_amount-COALESCE(rt.credited_by_as_of,0)-COALESCE(pa.paid_by_as_of,0))>0
       ORDER BY c.customer_name,si.invoice_date,si.created_at`, [asOf]
    );
    return { asOf, party, rows };
  }
  const { rows } = await pool.query(
    `SELECT v.id AS party_id,v.vendor_code AS party_code,v.vendor_name AS party_name,
            pi.id AS invoice_id,pi.purchase_number AS document_number,pi.purchase_date AS invoice_date,
            GREATEST(0,($1::date-pi.purchase_date))::int AS age_days,
            GREATEST(0, pi.net_amount - pi.initial_paid_amount - COALESCE(rt.credited_by_as_of,0) - COALESCE(pa.paid_by_as_of,0))::numeric(15,2) AS due_amount,
            lp.last_payment_date
     FROM purchase_invoices pi JOIN vendors v ON v.id=pi.vendor_id
     LEFT JOIN LATERAL (
       SELECT MAX(vp.payment_date) AS last_payment_date
       FROM vendor_payment_allocations a JOIN vendor_payments vp ON vp.id=a.vendor_payment_id
       WHERE a.purchase_invoice_id=pi.id AND a.is_reversed=FALSE AND vp.status='POSTED' AND vp.payment_date <= $1::date
     ) lp ON TRUE
     LEFT JOIN LATERAL (
       SELECT COALESCE(SUM(pr.total_amount),0) AS credited_by_as_of
       FROM purchase_returns pr WHERE pr.original_purchase_id=pi.id AND pr.status='POSTED' AND pr.return_date <= $1::date
     ) rt ON TRUE
     LEFT JOIN LATERAL (
       SELECT COALESCE(SUM(a.allocated_amount),0) AS paid_by_as_of
       FROM vendor_payment_allocations a
       JOIN vendor_payments vp ON vp.id=a.vendor_payment_id
       WHERE a.purchase_invoice_id=pi.id AND a.is_reversed=FALSE
         AND vp.status='POSTED' AND vp.payment_date <= $1::date
     ) pa ON TRUE
     WHERE pi.status='POSTED' AND pi.purchase_date <= $1::date
       AND (pi.net_amount-pi.initial_paid_amount-COALESCE(rt.credited_by_as_of,0)-COALESCE(pa.paid_by_as_of,0))>0
     ORDER BY v.vendor_name,pi.purchase_date,pi.created_at`, [asOf]
  );
  return { asOf, party, rows };
}

export async function getProfitLossReport(fromValue: string | null, toValue: string | null) {
  const from = validDate(fromValue, 'from');
  const to = validDate(toValue, 'to');
  if (from > to) throw new Error('From date cannot be later than To date.');
  const { rows } = await pool.query(
    `SELECT coa.code,coa.name,coa.account_type,
            SUM(jl.debit)::numeric(15,2) AS debit,
            SUM(jl.credit)::numeric(15,2) AS credit,
            CASE WHEN coa.account_type='REVENUE' THEN SUM(jl.credit-jl.debit)
                 WHEN coa.account_type='EXPENSE' THEN SUM(jl.debit-jl.credit) ELSE 0 END::numeric(15,2) AS net_amount
     FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_id
     JOIN chart_of_accounts coa ON coa.id=jl.gl_account_id
     WHERE je.status='POSTED' AND je.entry_date BETWEEN $1::date AND $2::date
       AND coa.account_type IN ('REVENUE','EXPENSE')
     GROUP BY coa.code,coa.name,coa.account_type
     HAVING SUM(jl.debit)<>0 OR SUM(jl.credit)<>0
     ORDER BY coa.account_type,coa.code`, [from,to]
  );
  // PostgreSQL NUMERIC values arrive as decimal strings. Sum integer cents so
  // the report total cannot drift because of JavaScript binary floating-point.
  const toCents = (value: unknown): bigint => {
    const raw = String(value ?? '0').trim();
    const match = /^(-?)(\d+)(?:\.(\d{1,}))?$/.exec(raw);
    if (!match) throw new Error('Profit & Loss contains an invalid monetary value.');
    const fraction = (match[3] || '').padEnd(3, '0');
    // NUMERIC(15,2) is expected from the query; reject unexpected precision
    // instead of silently rounding a malformed database result.
    if (fraction.length > 3 && /[1-9]/.test(fraction.slice(2))) {
      throw new Error('Profit & Loss contains an amount with unsupported decimal precision.');
    }
    const cents = BigInt(match[2]) * 100n + BigInt((fraction.slice(0, 2) || '00').padEnd(2, '0'));
    return match[1] ? -cents : cents;
  };
  const formatCents = (cents: bigint) => Number(`${cents < 0n ? '-' : ''}${(cents < 0n ? -cents : cents) / 100n}.${String((cents < 0n ? -cents : cents) % 100n).padStart(2, '0')}`);
  const incomeCents: bigint = rows.filter((r:any)=>r.account_type==='REVENUE').reduce((sum:bigint,r:any):bigint=>sum+toCents(r.net_amount),0n);
  const expenseCents: bigint = rows.filter((r:any)=>r.account_type==='EXPENSE').reduce((sum:bigint,r:any):bigint=>sum+toCents(r.net_amount),0n);
  return { from, to, income:formatCents(incomeCents), expenses:formatCents(expenseCents), netProfit:formatCents(incomeCents-expenseCents), rows };
}
