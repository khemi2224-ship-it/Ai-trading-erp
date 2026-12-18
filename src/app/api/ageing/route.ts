import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function validDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function fail(error: unknown) {
  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Ageing report failed.' },
    { status: error instanceof AuthError ? error.status : 400 }
  );
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('ageing', 'view');
    const asOf = req.nextUrl.searchParams.get('asOf');
    const party = req.nextUrl.searchParams.get('party') || 'BOTH';
    if (!validDate(asOf)) throw new Error('Select a valid ageing date.');
    if (!['BOTH', 'CUSTOMERS', 'VENDORS'].includes(party)) throw new Error('Invalid party filter.');

    const [customers, vendors] = await Promise.all([
      party === 'VENDORS' ? Promise.resolve({ rows: [] as any[] }) : pool.query(
        `SELECT si.id,si.invoice_number AS document_number,si.invoice_date AS document_date,
                c.customer_code AS party_code,c.customer_name AS party_name,
                GREATEST(0,si.net_amount-si.initial_paid_amount-COALESCE(rt.returned,0)-COALESCE(pa.paid,0))::numeric(15,2) AS due,
                lp.last_payment_date
         FROM sales_invoices si JOIN customers c ON c.id=si.customer_id
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(sr.total_amount),0) AS returned
           FROM sales_returns sr WHERE sr.original_invoice_id=si.id AND sr.status='POSTED' AND sr.return_date<=$1::date
         ) rt ON TRUE
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(ca.allocated_amount),0) AS paid
           FROM customer_payment_allocations ca JOIN customer_receipts cr ON cr.id=ca.customer_receipt_id
           WHERE ca.sales_invoice_id=si.id AND ca.is_reversed=FALSE AND cr.status='POSTED' AND cr.receipt_date<=$1::date
         ) pa ON TRUE
         LEFT JOIN LATERAL (
           SELECT MAX(cr.receipt_date) AS last_payment_date
           FROM customer_payment_allocations ca JOIN customer_receipts cr ON cr.id=ca.customer_receipt_id
           WHERE ca.sales_invoice_id=si.id AND ca.is_reversed=FALSE AND cr.status='POSTED' AND cr.receipt_date<=$1::date
         ) lp ON TRUE
         WHERE si.status='POSTED' AND si.invoice_date<=$1::date
           AND (si.net_amount-si.initial_paid_amount-COALESCE(rt.returned,0)-COALESCE(pa.paid,0))>0
         ORDER BY c.customer_name,si.invoice_date,si.created_at`, [asOf]
      ),
      party === 'CUSTOMERS' ? Promise.resolve({ rows: [] as any[] }) : pool.query(
        `SELECT pi.id,pi.purchase_number AS document_number,pi.purchase_date AS document_date,
                v.vendor_code AS party_code,v.vendor_name AS party_name,
                GREATEST(0,pi.net_amount-pi.initial_paid_amount-COALESCE(rt.returned,0)-COALESCE(pa.paid,0))::numeric(15,2) AS due,
                lp.last_payment_date
         FROM purchase_invoices pi JOIN vendors v ON v.id=pi.vendor_id
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(pr.total_amount),0) AS returned
           FROM purchase_returns pr WHERE pr.original_purchase_id=pi.id AND pr.status='POSTED' AND pr.return_date<=$1::date
         ) rt ON TRUE
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(va.allocated_amount),0) AS paid
           FROM vendor_payment_allocations va JOIN vendor_payments vp ON vp.id=va.vendor_payment_id
           WHERE va.purchase_invoice_id=pi.id AND va.is_reversed=FALSE AND vp.status='POSTED' AND vp.payment_date<=$1::date
         ) pa ON TRUE
         LEFT JOIN LATERAL (
           SELECT MAX(vp.payment_date) AS last_payment_date
           FROM vendor_payment_allocations va JOIN vendor_payments vp ON vp.id=va.vendor_payment_id
           WHERE va.purchase_invoice_id=pi.id AND va.is_reversed=FALSE AND vp.status='POSTED' AND vp.payment_date<=$1::date
         ) lp ON TRUE
         WHERE pi.status='POSTED' AND pi.purchase_date<=$1::date
           AND (pi.net_amount-pi.initial_paid_amount-COALESCE(rt.returned,0)-COALESCE(pa.paid,0))>0
         ORDER BY v.vendor_name,pi.purchase_date,pi.created_at`, [asOf]
      )
    ]);

    const asOfDate = new Date(`${asOf}T00:00:00.000Z`);
    const convert = (items: any[], type: string) => items.map(r => {
      const days = Math.max(0, Math.floor((asOfDate.getTime() - new Date(`${String(r.document_date).slice(0, 10)}T00:00:00.000Z`).getTime()) / 86400000));
      const due = Number(r.due);
      return { ...r, party_type: type, due, age_days: days, current: days <= 30 ? due : 0, days31_60: days >= 31 && days <= 60 ? due : 0, days61_90: days >= 61 && days <= 90 ? due : 0, over90: days > 90 ? due : 0 };
    });
    const rows = [...convert(customers.rows, 'CUSTOMER'), ...convert(vendors.rows, 'VENDOR')]
      .sort((a, b) => a.party_name.localeCompare(b.party_name) || String(a.document_date).localeCompare(String(b.document_date)));
    const totals = rows.reduce((t, r) => ({ due: t.due + r.due, current: t.current + r.current, days31_60: t.days31_60 + r.days31_60, days61_90: t.days61_90 + r.days61_90, over90: t.over90 + r.over90 }), { due: 0, current: 0, days31_60: 0, days61_90: 0, over90: 0 });
    return NextResponse.json({ asOf, party, rows, totals });
  } catch (error) { return fail(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
