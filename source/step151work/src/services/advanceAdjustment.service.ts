import type { Pool } from 'pg';
import { nextDocNumber, postJournalEntry } from '../lib/accounting';

type Allocation = { invoiceId: string; amount: number };

const validMoney = (value: number) =>
  Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;

function validateAllocations(allocations: Allocation[], partyLabel: 'invoice' | 'bill') {
  if (!Array.isArray(allocations) || allocations.length === 0) {
    throw new Error(`Select at least one outstanding customer ${partyLabel === 'invoice' ? 'invoice' : 'bill'}.`);
  }
  const seen = new Set<string>();
  for (const allocation of allocations) {
    if (!allocation || typeof allocation.invoiceId !== 'string' || !allocation.invoiceId.trim() ||
        seen.has(allocation.invoiceId) || !validMoney(allocation.amount) || allocation.amount <= 0) {
      throw new Error(`Each ${partyLabel} must be selected once with a positive amount having at most two decimal places.`);
    }
    seen.add(allocation.invoiceId);
  }
}

export async function applyCustomerAdvance(pool: Pool, input: { date:string; customerId:string; allocations:Allocation[]; remarks?:string; userId:string }) {
  validateAllocations(input.allocations, 'invoice');
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const {rows:party}=await client.query<{advance_balance:string}>(`SELECT advance_balance FROM customers WHERE id=$1 AND is_active=TRUE FOR UPDATE`,[input.customerId]);
    if(!party.length) throw new Error('Customer not found or inactive.');
    let total=0;
    for(const a of input.allocations){total=Number((total+Number(a.amount.toFixed(2))).toFixed(2));}
    if(total>Number(party[0].advance_balance)+0.001)throw new Error('Selected allocations exceed the available customer advance.');
    const number=await nextDocNumber(client,'ADVANCE_ADJUSTMENT');
    const {rows:head}=await client.query(`INSERT INTO advance_adjustments(adjustment_number,adjustment_date,party_type,customer_id,amount,remarks,created_by) VALUES($1,$2,'CUSTOMER',$3,$4,$5,$6) RETURNING id`,[number,input.date,input.customerId,total,input.remarks??null,input.userId]);
    for(const a of [...input.allocations].sort((x,y)=>x.invoiceId.localeCompare(y.invoiceId))){
      const {rows}=await client.query<{id:string;net_amount:string;paid_amount:string;credited_amount:string}>(`SELECT id,net_amount,paid_amount,credited_amount FROM sales_invoices WHERE id=$1 AND customer_id=$2 AND status='POSTED' FOR UPDATE`,[a.invoiceId,input.customerId]);
      if(!rows.length)throw new Error('A selected invoice does not belong to this customer or is not posted.');
      const due=Number((Number(rows[0].net_amount)-Number(rows[0].paid_amount)-Number(rows[0].credited_amount)).toFixed(2));
      const amount=Number(a.amount.toFixed(2)); if(amount>due+0.001)throw new Error(`Allocation for invoice ${rows[0].id} exceeds its outstanding balance.`);
      const after=Number((due-amount).toFixed(2));
      await client.query(`UPDATE sales_invoices SET paid_amount=paid_amount+$1 WHERE id=$2`,[amount,rows[0].id]);
      await client.query(`INSERT INTO advance_adjustment_allocations(adjustment_id,sales_invoice_id,allocated_amount,remaining_after) VALUES($1,$2,$3,$4)`,[head[0].id,rows[0].id,amount,after]);
    }
    await client.query(`UPDATE customers SET advance_balance=advance_balance-$1 WHERE id=$2`,[total,input.customerId]);
    const journalId=await postJournalEntry(client,{entryDate:input.date,sourceType:'ADVANCE_ADJUSTMENT',sourceId:head[0].id,description:`Customer advance applied ${number}`,createdBy:input.userId,lines:[{glCode:'2100',debit:total,credit:0,partyType:'CUSTOMER',partyId:input.customerId},{glCode:'1100',debit:0,credit:total,partyType:'CUSTOMER',partyId:input.customerId}]});
    await client.query(`UPDATE advance_adjustments SET journal_id=$1 WHERE id=$2`,[journalId,head[0].id]);
    await client.query('COMMIT'); return {adjustmentNumber:number,amount:total};
  } catch(e){await client.query('ROLLBACK');throw e;} finally{client.release();}
}

export async function applyVendorAdvance(pool: Pool, input: { date:string; vendorId:string; allocations:Allocation[]; remarks?:string; userId:string }) {
  validateAllocations(input.allocations, 'bill');
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const {rows:party}=await client.query<{advance_balance:string}>(`SELECT advance_balance FROM vendors WHERE id=$1 AND is_active=TRUE FOR UPDATE`,[input.vendorId]);
    if(!party.length) throw new Error('Supplier not found or inactive.');
    let total=0;
    for(const a of input.allocations){total=Number((total+Number(a.amount.toFixed(2))).toFixed(2));}
    if(total>Number(party[0].advance_balance)+0.001)throw new Error('Selected allocations exceed the available supplier advance.');
    const number=await nextDocNumber(client,'ADVANCE_ADJUSTMENT');
    const {rows:head}=await client.query(`INSERT INTO advance_adjustments(adjustment_number,adjustment_date,party_type,vendor_id,amount,remarks,created_by) VALUES($1,$2,'VENDOR',$3,$4,$5,$6) RETURNING id`,[number,input.date,input.vendorId,total,input.remarks??null,input.userId]);
    for(const a of [...input.allocations].sort((x,y)=>x.invoiceId.localeCompare(y.invoiceId))){
      const {rows}=await client.query<{id:string;net_amount:string;paid_amount:string;credited_amount:string}>(`SELECT id,net_amount,paid_amount,credited_amount FROM purchase_invoices WHERE id=$1 AND vendor_id=$2 AND status='POSTED' FOR UPDATE`,[a.invoiceId,input.vendorId]);
      if(!rows.length)throw new Error('A selected bill does not belong to this supplier or is not posted.');
      const due=Number((Number(rows[0].net_amount)-Number(rows[0].paid_amount)-Number(rows[0].credited_amount)).toFixed(2));
      const amount=Number(a.amount.toFixed(2)); if(amount>due+0.001)throw new Error(`Allocation for bill ${rows[0].id} exceeds its outstanding balance.`);
      const after=Number((due-amount).toFixed(2));
      await client.query(`UPDATE purchase_invoices SET paid_amount=paid_amount+$1 WHERE id=$2`,[amount,rows[0].id]);
      await client.query(`INSERT INTO advance_adjustment_allocations(adjustment_id,purchase_invoice_id,allocated_amount,remaining_after) VALUES($1,$2,$3,$4)`,[head[0].id,rows[0].id,amount,after]);
    }
    await client.query(`UPDATE vendors SET advance_balance=advance_balance-$1 WHERE id=$2`,[total,input.vendorId]);
    const journalId=await postJournalEntry(client,{entryDate:input.date,sourceType:'ADVANCE_ADJUSTMENT',sourceId:head[0].id,description:`Supplier advance applied ${number}`,createdBy:input.userId,lines:[{glCode:'2010',debit:total,credit:0,partyType:'VENDOR',partyId:input.vendorId},{glCode:'1300',debit:0,credit:total,partyType:'VENDOR',partyId:input.vendorId}]});
    await client.query(`UPDATE advance_adjustments SET journal_id=$1 WHERE id=$2`,[journalId,head[0].id]);
    await client.query('COMMIT'); return {adjustmentNumber:number,amount:total};
  } catch(e){await client.query('ROLLBACK');throw e;} finally{client.release();}
}
