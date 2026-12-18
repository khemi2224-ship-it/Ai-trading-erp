import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { nextDocNumber, postJournalEntry } from '@/lib/accounting';

const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : 'Damage stock write-off failed.' }, { status: e instanceof AuthError ? e.status : 400 });
const validDate = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
const money = (v: number) => Number((v + Number.EPSILON).toFixed(2));
const qty4 = (v: number) => Number.isFinite(v) && v > 0 && Math.abs(v * 10000 - Math.round(v * 10000)) < 1e-7;

async function GETImpl() {
  try {
    await requirePermission('stock-operations', 'view');
    const [warehouses, damaged, entries] = await Promise.all([
      pool.query(`SELECT id,code,name FROM warehouses WHERE is_active=TRUE ORDER BY name`),
      pool.query(`SELECT ws.product_id,p.product_code,p.product_name,p.avg_cost_rate,ws.warehouse_id,w.name warehouse_name,ws.qty_damaged FROM warehouse_stock ws JOIN products p ON p.id=ws.product_id JOIN warehouses w ON w.id=ws.warehouse_id WHERE ws.qty_damaged>0 AND p.is_active=TRUE AND w.is_active=TRUE ORDER BY p.product_name,w.name`),
      pool.query(`SELECT d.id,d.damage_number,d.damage_date,d.total_amount,d.damage_reason,w.name warehouse_name,d.status FROM damage_stock_entries d JOIN warehouses w ON w.id=d.warehouse_id ORDER BY d.created_at DESC LIMIT 100`),
    ]);
    return NextResponse.json({ warehouses: warehouses.rows, damagedStock: damaged.rows, entries: entries.rows });
  } catch (e) { return fail(e); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('stock-operations', 'approve');
    const b = await req.json();
    if (!validDate(b.damageDate)) throw new Error('Enter a valid damage write-off date.');
    const warehouseId = String(b.warehouseId || '');
    const reason = String(b.reason || '').trim();
    if (!warehouseId || !reason) throw new Error('Warehouse and damage/wastage reason are required.');
    if (!Array.isArray(b.items) || !b.items.length) throw new Error('Add at least one damaged product.');
    const raw = b.items.map((x: any) => ({ productId: String(x.productId || ''), quantity: Number(x.quantity) }));
    if (raw.some((x: any) => !x.productId || !qty4(x.quantity))) throw new Error('Each product needs a positive write-off quantity with at most four decimal places.');
    const grouped = new Map<string, number>();
    for (const line of raw) grouped.set(line.productId, Number(((grouped.get(line.productId) || 0) + line.quantity).toFixed(4)));
    const items = [...grouped.entries()].map(([productId, quantity]) => ({ productId, quantity })).sort((a, b) => a.productId.localeCompare(b.productId));
    if (items.some(x => !qty4(x.quantity))) throw new Error('Combined product quantity is invalid.');

    const result = await withTransaction(async client => {
      const wh = await client.query(`SELECT id FROM warehouses WHERE id=$1 AND is_active=TRUE`, [warehouseId]);
      if (wh.rowCount !== 1) throw new Error('Selected warehouse is missing or inactive.');
      const ids = items.map(x => x.productId);
      const products = await client.query(`SELECT id,product_name,avg_cost_rate FROM products WHERE id=ANY($1::uuid[]) AND is_active=TRUE ORDER BY id FOR UPDATE`, [ids]);
      if (products.rowCount !== ids.length) throw new Error('One or more selected products are missing or inactive.');
      const costById = new Map(products.rows.map((p: any) => [p.id, Number(p.avg_cost_rate || 0)]));
      const stockRows = await client.query(`SELECT product_id,qty_damaged FROM warehouse_stock WHERE warehouse_id=$1 AND product_id=ANY($2::uuid[]) ORDER BY product_id FOR UPDATE`, [warehouseId, ids]);
      const stockById = new Map(stockRows.rows.map((s: any) => [s.product_id, Number(s.qty_damaged)]));
      const lines = items.map(item => {
        const available = Number(stockById.get(item.productId) || 0);
        const product: any = products.rows.find((p: any) => p.id === item.productId);
        if (item.quantity > available + 1e-7) throw new Error(`Write-off exceeds damaged stock for ${product?.product_name || item.productId}. Available: ${available}`);
        const unitCost = Number(costById.get(item.productId) || 0);
        if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error('Product average cost is invalid.');
        return { ...item, available, unitCost, amount: money(item.quantity * unitCost) };
      });
      const total = money(lines.reduce((sum, line) => money(sum + line.amount), 0));
      const number = await nextDocNumber(client, 'DAMAGE_STOCK');
      const head = await client.query(`INSERT INTO damage_stock_entries(damage_number,damage_date,warehouse_id,total_amount,damage_reason,status,created_by,approved_by) VALUES($1,$2,$3,$4,$5,'POSTED',$6,$6) RETURNING id,damage_number`, [number, b.damageDate, warehouseId, total, reason, user.userId]);
      const damageId = head.rows[0].id;
      for (const line of lines) {
        const after = Number((line.available - line.quantity).toFixed(4));
        const update = await client.query(`UPDATE warehouse_stock SET qty_damaged=$3 WHERE product_id=$1 AND warehouse_id=$2 AND qty_damaged >= $4`, [line.productId, warehouseId, after, line.quantity]);
        if (update.rowCount !== 1) throw new Error('Damaged stock changed during write-off; no entries were posted.');
        await client.query(`INSERT INTO damage_stock_items(damage_entry_id,product_id,quantity,rate,amount,unit_cost) VALUES($1,$2,$3,$4,$5,$4)`, [damageId, line.productId, line.quantity, line.unitCost, line.amount]);
        await client.query(`INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by) VALUES($1,$2,$3,'DAMAGE_OUT',$4,TRUE,$5,$6,$7,'DAMAGE_STOCK',$8,$9,$10)`, [b.damageDate, line.productId, warehouseId, -line.quantity, line.unitCost, line.amount, after, damageId, `Write-off ${number}: ${reason}`, user.userId]);
      }
      let journalId: string | null = null;
      if (total > 0) {
        journalId = await postJournalEntry(client, { entryDate: b.damageDate, sourceType: 'DAMAGE_STOCK', sourceId: damageId, description: `Damaged stock write-off ${number}: ${reason}`, createdBy: user.userId, approvedBy: user.userId, lines: [
          { glCode: '5100', debit: total, credit: 0, memo: `Damage & wastage expense ${number}` },
          { glCode: '1210', debit: 0, credit: total, memo: `Remove damaged stock asset ${number}` },
        ] });
        await client.query(`UPDATE damage_stock_entries SET journal_id=$2 WHERE id=$1`, [damageId, journalId]);
      }
      return { ...head.rows[0], totalAmount: total, journalId, itemCount: lines.length };
    });
    return NextResponse.json({ damageWriteOff: result }, { status: 201 });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
