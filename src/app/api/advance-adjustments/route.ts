import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { applyCustomerAdvance, applyVendorAdvance } from '@/services/advanceAdjustment.service';
function fail(error:unknown){const status=error instanceof AuthError?error.status:400;return NextResponse.json({error:error instanceof Error?error.message:'Advance adjustment failed.'},{status});}
function validDate(v:unknown):v is string{if(typeof v!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v))return false;const d=new Date(`${v}T00:00:00.000Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
async function GETImpl(){try{await requirePermission('advance-adjustments','view');const [customers,vendors,sales,purchases,history]=await Promise.all([
 pool.query(`SELECT id,customer_code,customer_name,advance_balance FROM customers WHERE is_active AND advance_balance>0 ORDER BY customer_name`),
 pool.query(`SELECT id,vendor_code,vendor_name,advance_balance FROM vendors WHERE is_active AND advance_balance>0 ORDER BY vendor_name`),
 pool.query(`SELECT id,invoice_number,invoice_date,net_amount,paid_amount,credited_amount,customer_id FROM sales_invoices WHERE status='POSTED' AND net_amount-paid_amount-credited_amount>0 ORDER BY invoice_date,created_at`),
 pool.query(`SELECT id,purchase_number,purchase_date,net_amount,paid_amount,credited_amount,vendor_id FROM purchase_invoices WHERE status='POSTED' AND net_amount-paid_amount-credited_amount>0 ORDER BY purchase_date,created_at`),
 pool.query(`SELECT a.adjustment_number,a.adjustment_date,a.party_type,a.amount,COALESCE(c.customer_name,v.vendor_name) party_name FROM advance_adjustments a LEFT JOIN customers c ON c.id=a.customer_id LEFT JOIN vendors v ON v.id=a.vendor_id ORDER BY a.created_at DESC LIMIT 100`)
]);return NextResponse.json({customers:customers.rows,vendors:vendors.rows,salesInvoices:sales.rows,purchaseBills:purchases.rows,history:history.rows});}catch(e){return fail(e);}}
async function POSTImpl(req:NextRequest){try{const body=await req.json();if(!validDate(body.date))throw new Error('Valid adjustment date is required.');if(!Array.isArray(body.allocations))throw new Error('Invoice allocations are required.');const allocations=body.allocations.map((a:any)=>({invoiceId:String(a.invoiceId||''),amount:Number(a.amount)}));let result;if(body.partyType==='CUSTOMER'){const user=await requirePermission('advance-adjustments','create');if(!body.partyId)throw new Error('Select a customer.');result=await applyCustomerAdvance(pool,{date:body.date,customerId:body.partyId,allocations,remarks:String(body.remarks||'').trim()||undefined,userId:user.userId});}else if(body.partyType==='VENDOR'){const user=await requirePermission('advance-adjustments','create');if(!body.partyId)throw new Error('Select a supplier.');result=await applyVendorAdvance(pool,{date:body.date,vendorId:body.partyId,allocations,remarks:String(body.remarks||'').trim()||undefined,userId:user.userId});}else throw new Error('Select Customer or Supplier.');return NextResponse.json({adjustment:result},{status:201});}catch(e){return fail(e);}}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
