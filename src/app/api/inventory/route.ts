import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function money(value: number) {
  return Number((value + Number.EPSILON).toFixed(2));
}

function hasAtMostDecimals(value: number, places: number) {
  return Number.isFinite(value) && Math.abs(value * (10 ** places) - Math.round(value * (10 ** places))) < 1e-7;
}

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Inventory request failed.' }, { status });
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('inventory', 'view');
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const [products, warehouses, categories, units] = await Promise.all([
      pool.query(`SELECT p.id,p.product_code,p.product_name,p.category_id,c.name AS category_name,p.unit_id,u.name AS unit_name,p.purchase_rate,p.sale_rate,p.avg_cost_rate,p.min_stock_level,p.is_active,
        COALESCE(SUM(ws.qty_saleable),0) AS qty_saleable,COALESCE(SUM(ws.qty_damaged),0) AS qty_damaged,
        ROUND(COALESCE(SUM(ws.qty_saleable),0)*p.avg_cost_rate,2) AS saleable_stock_value,
        ROUND(COALESCE(SUM(ws.qty_damaged),0)*p.avg_cost_rate,2) AS damaged_stock_value,
        ROUND(COALESCE(SUM(ws.qty_saleable+ws.qty_damaged),0)*p.avg_cost_rate,2) AS total_stock_value,
        COALESCE(jsonb_agg(jsonb_build_object('warehouse_id',w.id,'warehouse_name',w.name,
          'qty_saleable',ws.qty_saleable,'qty_damaged',ws.qty_damaged,
          'saleable_value',ROUND(ws.qty_saleable*p.avg_cost_rate,2),
          'damaged_value',ROUND(ws.qty_damaged*p.avg_cost_rate,2),
          'total_value',ROUND((ws.qty_saleable+ws.qty_damaged)*p.avg_cost_rate,2)) ORDER BY w.name)
          FILTER (WHERE ws.warehouse_id IS NOT NULL),'[]'::jsonb) AS warehouse_balances
        FROM products p LEFT JOIN categories c ON c.id=p.category_id JOIN units u ON u.id=p.unit_id
        LEFT JOIN warehouse_stock ws ON ws.product_id=p.id
        LEFT JOIN warehouses w ON w.id=ws.warehouse_id
        WHERE ($1='' OR p.product_code ILIKE '%'||$1||'%' OR p.product_name ILIKE '%'||$1||'%')
        GROUP BY p.id,c.name,u.name ORDER BY p.product_name`, [q]),
      pool.query(`SELECT id,code,name,address,is_active FROM warehouses ORDER BY name`),
      pool.query(`SELECT id,name FROM categories ORDER BY name`),
      pool.query(`SELECT id,name FROM units ORDER BY name`),
    ]);
    return NextResponse.json({ products: products.rows, warehouses: warehouses.rows, categories: categories.rows, units: units.rows });
  } catch (e) { return fail(e); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('inventory', 'create');
    const body = await req.json();
    const action = String(body.action || 'product');
    if (action === 'category' || action === 'unit') {
      const name = String(body.name || '').trim();
      if (!name) throw new Error('Name is required.');
      const table = action === 'category' ? 'categories' : 'units';
      const { rows } = await pool.query(`INSERT INTO ${table}(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id,name`, [name]);
      return NextResponse.json({ [action]: rows[0] }, { status: 201 });
    }
    if (action === 'warehouse') {
      const code = String(body.code || '').trim().toUpperCase();
      const name = String(body.name || '').trim();
      if (!code || !name) throw new Error('Warehouse code and name are required.');
      const { rows } = await pool.query(`INSERT INTO warehouses(code,name,address) VALUES($1,$2,$3) RETURNING id,code,name,address,is_active`, [code,name,body.address || null]);
      return NextResponse.json({ warehouse: rows[0] }, { status: 201 });
    }
    if (action === 'product') {
      const code = String(body.productCode || '').trim().toUpperCase();
      const name = String(body.productName || '').trim();
      const unitId = Number(body.unitId);
      const categoryId = body.categoryId ? Number(body.categoryId) : null;
      const purchase = Number(body.purchaseRate || 0), sale = Number(body.saleRate || 0), min = Number(body.minStockLevel || 0);
      if (!code || !name || !Number.isInteger(unitId)) throw new Error('Product code, name and unit are required.');
      if (![purchase,sale,min].every(n => Number.isFinite(n) && n >= 0)) throw new Error('Rates and minimum stock must be valid non-negative numbers.');
      const { rows } = await pool.query(`INSERT INTO products(product_code,product_name,category_id,unit_id,purchase_rate,sale_rate,avg_cost_rate,min_stock_level,description)
        VALUES($1,$2,$3,$4,$5,$6,$5,$7,$8) RETURNING id,product_code,product_name,is_active`, [code,name,categoryId,unitId,purchase,sale,min,body.description || null]);
      return NextResponse.json({ product: rows[0] }, { status: 201 });
    }
    if (action === 'opening-stock') {
      const productId = String(body.productId || ''), warehouseId = String(body.warehouseId || '');
      const qty = Number(body.quantity), cost = Number(body.unitCost || 0);
      if (!productId || !warehouseId || !Number.isFinite(qty) || qty <= 0 || !hasAtMostDecimals(qty, 4) || !Number.isFinite(cost) || cost < 0 || !hasAtMostDecimals(cost, 4)) throw new Error('Product, warehouse, positive quantity (maximum 4 decimal places) and valid unit cost (maximum 4 decimal places) are required.');
      const txDate = String(body.txDate || new Date().toISOString().slice(0,10));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(txDate) || Number.isNaN(Date.parse(`${txDate}T00:00:00Z`)) || new Date(`${txDate}T00:00:00Z`).toISOString().slice(0,10) !== txDate) throw new Error('A valid stock date is required.');
      const result = await withTransaction(async client => {
        const exists = await client.query(`SELECT id,avg_cost_rate FROM products WHERE id=$1 AND is_active=TRUE FOR UPDATE`, [productId]);
        const wh = await client.query(`SELECT id FROM warehouses WHERE id=$1 AND is_active=TRUE`, [warehouseId]);
        if (!exists.rowCount || !wh.rowCount) throw new Error('Active product and warehouse are required.');
        const globalStock = await client.query(`SELECT COALESCE(SUM(qty_saleable + qty_damaged),0) AS total_qty FROM warehouse_stock WHERE product_id=$1`, [productId]);
        const oldGlobalQty = Number(globalStock.rows[0].total_qty);
        const oldCost = Number(exists.rows[0].avg_cost_rate || 0);
        const newAvgCost = oldGlobalQty + qty > 0
          ? Number(((oldGlobalQty * oldCost + qty * cost) / (oldGlobalQty + qty)).toFixed(4))
          : cost;
        await client.query(`INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable) VALUES($1,$2,$3)
          ON CONFLICT(product_id,warehouse_id) DO UPDATE SET qty_saleable=warehouse_stock.qty_saleable+EXCLUDED.qty_saleable`, [productId,warehouseId,qty]);
        await client.query(`UPDATE products SET avg_cost_rate=$2,updated_at=NOW() WHERE id=$1`, [productId,newAvgCost]);
        const balance = await client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2`, [productId,warehouseId]);
        const source = await client.query(`SELECT gen_random_uuid() AS id`);
        await client.query(`INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by)
          VALUES($1,$2,$3,'OPENING_STOCK',$4,FALSE,$5,$6,$7,'OPENING_STOCK',$8,$9,$10)`, [txDate,productId,warehouseId,qty,cost,money(qty*cost),balance.rows[0].qty_saleable,source.rows[0].id,body.remarks || 'Opening stock entry',user.userId]);
        return { balance: balance.rows[0].qty_saleable };
      });
      return NextResponse.json({ openingStock: result }, { status: 201 });
    }
    throw new Error('Unknown inventory action.');
  } catch (e) { return fail(e); }
}

async function PATCHImpl(req: NextRequest) {
  try {
    await requirePermission('inventory', 'edit');
    const body = await req.json();
    if (!body.id || typeof body.isActive !== 'boolean') throw new Error('Product ID and active status are required.');
    const { rows } = await pool.query(`UPDATE products SET is_active=$2,updated_at=NOW() WHERE id=$1 RETURNING id,product_code,product_name,is_active`, [body.id,body.isActive]);
    if (!rows.length) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ product: rows[0] });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
