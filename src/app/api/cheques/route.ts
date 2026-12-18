import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { postJournalEntry, nextDocNumber } from '@/lib/accounting';

function fail(error: unknown) { const dbError = error as { code?: string; constraint?: string }; if (dbError?.code === '23505' && dbError?.constraint === 'uq_cheques_direction_number_bank_normalized') return NextResponse.json({ error: 'This cheque number from this bank is already registered for this direction.' }, { status: 409 }); const status = error instanceof AuthError ? error.status : 400; return NextResponse.json({ error: error instanceof Error ? error.message : 'Cheque request failed.' }, { status }); }
function validDate(value: unknown): value is string { if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const d = new Date(`${value}T00:00:00.000Z`); return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value; }
const transitions: Record<string, string[]> = { INWARD: ['RECEIVED:DEPOSITED','RECEIVED:CANCELLED','DEPOSITED:CLEARED','DEPOSITED:BOUNCED','DEPOSITED:CANCELLED'], OUTWARD: ['ISSUED:CLEARED','ISSUED:BOUNCED','ISSUED:CANCELLED'] };
async function postChequeJournal(client: any, userId: string, chequeId: string, date: string, description: string, lines: any[]) {
  return postJournalEntry(client, { entryDate: date, sourceType: 'CHEQUE', sourceId: chequeId, description, createdBy: userId, lines });
}
async function linkChequeJournal(client: any, chequeId: string, journalId: string, eventType: string, createdBy: string) {
  await client.query('INSERT INTO cheque_journal_links (cheque_id,journal_id,event_type,created_by) VALUES ($1,$2,$3,$4)', [chequeId,journalId,eventType,createdBy]);
}
async function glId(client: any, code: string) { const r=await client.query('SELECT id FROM chart_of_accounts WHERE code=$1 AND is_active=TRUE',[code]); if(!r.rowCount) throw new Error(`Required Chart of Accounts code ${code} is missing or inactive.`); return r.rows[0].id; }

async function allocateChequeFIFO(client:any, direction:string, partyId:string, chequeId:string, amount:number, userId:string, date:string, bankAccountId:string, journalId:string) {
 let remaining=Number(amount.toFixed(2));
 if(direction==='INWARD') {
  const receiptNumber=await nextDocNumber(client,'CUSTOMER_RECEIPT');
  const receipt=(await client.query(`INSERT INTO customer_receipts (receipt_number,receipt_date,customer_id,amount,payment_method,cash_bank_account_id,reference_number,remarks,journal_id,created_by,cheque_id) VALUES ($1,$2,$3,$4,'CHEQUE',$5,$6,'Cheque register allocation',$7,$8,$9) RETURNING id`,[receiptNumber,date,partyId,amount,bankAccountId,chequeId,journalId,userId,chequeId])).rows[0];
  const invoices=await client.query(`SELECT id,net_amount,paid_amount,credited_amount FROM sales_invoices WHERE customer_id=$1 AND status='POSTED' AND (net_amount-paid_amount-credited_amount)>0 ORDER BY invoice_date ASC,created_at ASC FOR UPDATE`,[partyId]);
  for(const inv of invoices.rows){if(remaining<=0)break;const due=Number((Number(inv.net_amount)-Number(inv.paid_amount)-Number(inv.credited_amount)).toFixed(2));const alloc=Math.min(remaining,due);if(alloc<=0)continue;const after=Number((due-alloc).toFixed(2));await client.query('UPDATE sales_invoices SET paid_amount=paid_amount+$1 WHERE id=$2',[alloc,inv.id]);await client.query(`INSERT INTO customer_payment_allocations (customer_id,customer_receipt_id,sales_invoice_id,allocated_amount,invoice_remaining_after,allocation_method,allocated_by) VALUES ($1,$2,$3,$4,$5,'FIFO',$6)`,[partyId,receipt.id,inv.id,alloc,after,userId]);remaining=Number((remaining-alloc).toFixed(2));}
  if(remaining>0){await client.query('UPDATE customer_receipts SET unallocated_advance=$1 WHERE id=$2',[remaining,receipt.id]);await client.query('UPDATE customers SET advance_balance=advance_balance+$1 WHERE id=$2',[remaining,partyId]);}
 } else {
  const paymentNumber=await nextDocNumber(client,'VENDOR_PAYMENT');
  const payment=(await client.query(`INSERT INTO vendor_payments (payment_number,payment_date,vendor_id,amount,payment_method,cash_bank_account_id,reference_number,remarks,journal_id,created_by,cheque_id) VALUES ($1,$2,$3,$4,'CHEQUE',$5,$6,'Cheque register allocation',$7,$8,$9) RETURNING id`,[paymentNumber,date,partyId,amount,bankAccountId,chequeId,journalId,userId,chequeId])).rows[0];
  const bills=await client.query(`SELECT id,net_amount,paid_amount,credited_amount FROM purchase_invoices WHERE vendor_id=$1 AND status='POSTED' AND (net_amount-paid_amount-credited_amount)>0 ORDER BY purchase_date ASC,created_at ASC FOR UPDATE`,[partyId]);
  for(const bill of bills.rows){if(remaining<=0)break;const due=Number((Number(bill.net_amount)-Number(bill.paid_amount)-Number(bill.credited_amount)).toFixed(2));const alloc=Math.min(remaining,due);if(alloc<=0)continue;const after=Number((due-alloc).toFixed(2));await client.query('UPDATE purchase_invoices SET paid_amount=paid_amount+$1 WHERE id=$2',[alloc,bill.id]);await client.query(`INSERT INTO vendor_payment_allocations (vendor_id,vendor_payment_id,purchase_invoice_id,allocated_amount,bill_remaining_after,allocation_method,allocated_by) VALUES ($1,$2,$3,$4,$5,'FIFO',$6)`,[partyId,payment.id,bill.id,alloc,after,userId]);remaining=Number((remaining-alloc).toFixed(2));}
  if(remaining>0){await client.query('UPDATE vendor_payments SET unallocated_advance=$1 WHERE id=$2',[remaining,payment.id]);await client.query('UPDATE vendors SET advance_balance=advance_balance+$1 WHERE id=$2',[remaining,partyId]);}
 }
 await client.query('UPDATE cheques SET unallocated_advance=$2 WHERE id=$1',[chequeId,remaining]);
 // Reconcile the bridge before the enclosing cheque transaction can commit.
 // All arithmetic is compared in integer paisa to avoid floating-point drift.
 const bridge = direction === 'INWARD'
  ? await client.query(`SELECT r.id,r.status,r.amount,r.unallocated_advance,COALESCE(SUM(a.allocated_amount),0) AS allocated FROM customer_receipts r LEFT JOIN customer_payment_allocations a ON a.customer_receipt_id=r.id AND a.is_reversed=FALSE WHERE r.cheque_id=$1 GROUP BY r.id`,[chequeId])
  : await client.query(`SELECT p.id,p.status,p.amount,p.unallocated_advance,COALESCE(SUM(a.allocated_amount),0) AS allocated FROM vendor_payments p LEFT JOIN vendor_payment_allocations a ON a.vendor_payment_id=p.id AND a.is_reversed=FALSE WHERE p.cheque_id=$1 GROUP BY p.id`,[chequeId]);
 if (bridge.rowCount !== 1 || bridge.rows[0].status !== 'POSTED') throw new Error('Cheque must have exactly one posted receipt/payment bridge; allocation was rolled back.');
 const bridgedCents = Math.round((Number(bridge.rows[0].allocated) + Number(bridge.rows[0].unallocated_advance)) * 100);
 if (Math.round(Number(bridge.rows[0].amount) * 100) !== Math.round(amount * 100) || bridgedCents !== Math.round(amount * 100)) throw new Error('Cheque allocation does not reconcile to the original amount; allocation was rolled back.');
}
async function reverseChequeFIFO(client:any, row:any, userId:string, reason:string) {
 if(row.direction==='INWARD') {
  const receipt=(await client.query('SELECT * FROM customer_receipts WHERE cheque_id=$1 FOR UPDATE',[row.id])).rows[0];
  if(!receipt || receipt.status!=='POSTED') throw new Error('Linked customer receipt is missing or already reversed; cheque reversal stopped.');
  const allocations=await client.query('SELECT * FROM customer_payment_allocations WHERE customer_receipt_id=$1 AND is_reversed=FALSE FOR UPDATE',[receipt.id]);
  for(const a of allocations.rows){const restored=await client.query('UPDATE sales_invoices SET paid_amount=paid_amount-$1 WHERE id=$2 AND paid_amount >= $1',[a.allocated_amount,a.sales_invoice_id]);if(!restored.rowCount)throw new Error('Customer invoice paid amount cannot be safely restored; cheque reversal stopped.');await client.query('UPDATE customer_payment_allocations SET is_reversed=TRUE WHERE id=$1',[a.id]);}
  if(Number(receipt.unallocated_advance)>0){const restored=await client.query('UPDATE customers SET advance_balance=advance_balance-$1 WHERE id=$2 AND advance_balance >= $1',[receipt.unallocated_advance,row.customer_id]);if(!restored.rowCount)throw new Error('Customer advance cannot be safely restored; cheque reversal stopped.');}
  await client.query(`UPDATE customer_receipts SET status='CANCELLED',cancelled_by=$2,cancelled_at=NOW(),cancellation_reason=$3 WHERE id=$1`,[receipt.id,userId,reason]);
 } else {
  const payment=(await client.query('SELECT * FROM vendor_payments WHERE cheque_id=$1 FOR UPDATE',[row.id])).rows[0];
  if(!payment || payment.status!=='POSTED') throw new Error('Linked supplier payment is missing or already reversed; cheque reversal stopped.');
  const allocations=await client.query('SELECT * FROM vendor_payment_allocations WHERE vendor_payment_id=$1 AND is_reversed=FALSE FOR UPDATE',[payment.id]);
  for(const a of allocations.rows){const restored=await client.query('UPDATE purchase_invoices SET paid_amount=paid_amount-$1 WHERE id=$2 AND paid_amount >= $1',[a.allocated_amount,a.purchase_invoice_id]);if(!restored.rowCount)throw new Error('Supplier bill paid amount cannot be safely restored; cheque reversal stopped.');await client.query('UPDATE vendor_payment_allocations SET is_reversed=TRUE WHERE id=$1',[a.id]);}
  if(Number(payment.unallocated_advance)>0){const restored=await client.query('UPDATE vendors SET advance_balance=advance_balance-$1 WHERE id=$2 AND advance_balance >= $1',[payment.unallocated_advance,row.vendor_id]);if(!restored.rowCount)throw new Error('Supplier advance cannot be safely restored; cheque reversal stopped.');}
  await client.query(`UPDATE vendor_payments SET status='CANCELLED',cancelled_by=$2,cancelled_at=NOW(),cancellation_reason=$3 WHERE id=$1`,[payment.id,userId,reason]);
 }
 await client.query('UPDATE cheques SET unallocated_advance=0 WHERE id=$1',[row.id]);
}

async function GETImpl(req: NextRequest) {
 try {
  await requirePermission('cheques','view');
  const status=req.nextUrl.searchParams.get('status'), direction=req.nextUrl.searchParams.get('direction'), fromDate=req.nextUrl.searchParams.get('fromDate'), toDate=req.nextUrl.searchParams.get('toDate');
  if(fromDate&&!validDate(fromDate)) throw new Error('Enter a valid start date.'); if(toDate&&!validDate(toDate)) throw new Error('Enter a valid end date.'); if(fromDate&&toDate&&fromDate>toDate) throw new Error('Start date cannot be after end date.');
  const [cheques,customers,vendors,accounts,history]=await Promise.all([
   pool.query(`SELECT ch.id,ch.direction,ch.cheque_number,ch.bank_name,ch.account_name,ch.cheque_date,ch.amount,ch.party_type,ch.customer_id,ch.vendor_id,ch.cash_bank_account_id,ch.status,ch.unallocated_advance,ch.remarks,ch.created_at,cu.customer_name,v.vendor_name,cba.account_name AS linked_account_name FROM cheques ch LEFT JOIN customers cu ON cu.id=ch.customer_id LEFT JOIN vendors v ON v.id=ch.vendor_id LEFT JOIN cash_bank_accounts cba ON cba.id=ch.cash_bank_account_id WHERE ($1::text IS NULL OR ch.status=$1) AND ($2::text IS NULL OR ch.direction=$2) AND ($3::date IS NULL OR ch.cheque_date >= $3::date) AND ($4::date IS NULL OR ch.cheque_date <= $4::date) ORDER BY ch.cheque_date DESC,ch.created_at DESC LIMIT 500`,[status||null,direction||null,fromDate||null,toDate||null]),
   pool.query('SELECT id,customer_code,customer_name FROM customers WHERE is_active ORDER BY customer_name'),pool.query('SELECT id,vendor_code,vendor_name FROM vendors WHERE is_active ORDER BY vendor_name'),pool.query('SELECT id,account_name,account_type FROM cash_bank_accounts WHERE is_active ORDER BY account_type,account_name'),pool.query(`SELECT h.id,h.cheque_id,h.old_status,h.new_status,h.remarks,h.changed_at,u.full_name AS changed_by_name,ch.cheque_number,ch.bank_name,ch.direction,cu.customer_name,v.vendor_name FROM cheque_status_history h JOIN users u ON u.id=h.changed_by JOIN cheques ch ON ch.id=h.cheque_id LEFT JOIN customers cu ON cu.id=ch.customer_id LEFT JOIN vendors v ON v.id=ch.vendor_id WHERE ($1::date IS NULL OR h.changed_at >= $1::date) AND ($2::date IS NULL OR h.changed_at < ($2::date + INTERVAL '1 day')) AND ($3::text IS NULL OR ch.direction=$3) AND ($4::text IS NULL OR ch.status=$4) ORDER BY h.changed_at DESC LIMIT 500`,[fromDate||null,toDate||null,direction||null,status||null])
  ]);
  return NextResponse.json({cheques:cheques.rows,customers:customers.rows,vendors:vendors.rows,accounts:accounts.rows,history:history.rows});
 } catch(error) { return fail(error); }
}

async function POSTImpl(req: NextRequest) {
 const client=await pool.connect();
 try {
  const user=await requirePermission('cheques','create'); const b=await req.json();
  const direction=String(b.direction||''), partyType=String(b.partyType||''), amount=Number(b.amount);
  if(!['INWARD','OUTWARD'].includes(direction)) throw new Error('Select inward or outward cheque.');
  if((direction==='INWARD'&&partyType!=='CUSTOMER')||(direction==='OUTWARD'&&partyType!=='VENDOR')) throw new Error('Cheque direction and party type do not match.');
  if(!String(b.chequeNumber||'').trim()||!String(b.bankName||'').trim()||!String(b.accountName||'').trim()) throw new Error('Cheque number, bank name and account name are required.');
  if(!validDate(b.chequeDate)) throw new Error('Enter a valid cheque date.'); if(!Number.isFinite(amount)||amount<=0||Math.abs(amount*100-Math.round(amount*100))>1e-8) throw new Error('Cheque amount must be greater than zero and have at most two decimal places.');
  const partyId=direction==='INWARD'?b.customerId:b.vendorId; if(!partyId) throw new Error('Select the related customer or supplier.'); if(!b.cashBankAccountId) throw new Error('Select the bank account that will receive or pay this cheque.');
  await client.query('BEGIN');
  const partyTable=direction==='INWARD'?'customers':'vendors'; const party=await client.query(`SELECT id FROM ${partyTable} WHERE id=$1 AND is_active FOR UPDATE`,[partyId]); if(!party.rowCount) throw new Error('Selected party was not found or is inactive.');
  const bankAccount=await client.query("SELECT id FROM cash_bank_accounts WHERE id=$1 AND is_active=TRUE AND account_type='BANK'",[b.cashBankAccountId]); if(!bankAccount.rowCount) throw new Error('Select an active bank account for cheque processing.');
  const duplicate=await client.query('SELECT id FROM cheques WHERE direction=$1 AND lower(btrim(cheque_number))=lower(btrim($2)) AND lower(btrim(bank_name))=lower(btrim($3))',[direction,String(b.chequeNumber).trim(),String(b.bankName).trim()]); if(duplicate.rowCount) throw new Error('This cheque number from this bank is already registered for this direction.');
  const result=await client.query(`INSERT INTO cheques (direction,cheque_number,bank_name,account_name,cheque_date,amount,party_type,customer_id,vendor_id,cash_bank_account_id,status,remarks,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,[direction,String(b.chequeNumber).trim(),String(b.bankName).trim(),String(b.accountName).trim(),b.chequeDate,amount,partyType,direction==='INWARD'?partyId:null,direction==='OUTWARD'?partyId:null,b.cashBankAccountId||null,direction==='INWARD'?'RECEIVED':'ISSUED',String(b.remarks||'').trim()||null,user.userId]);
  const id=result.rows[0].id; const ar=await glId(client,'1100'), ap=await glId(client,'2010'), chIn=await glId(client,'1400'), chOut=await glId(client,'2200');
  const journalId=direction==='INWARD'
   ? await postChequeJournal(client,user.userId,id,b.chequeDate,`Customer cheque received ${b.chequeNumber}`,[{glAccountId:chIn,debit:amount,credit:0,memo:'Cheque in hand'},{glAccountId:ar,debit:0,credit:amount,partyType:'CUSTOMER',partyId,memo:'Customer cheque received'}])
   : await postChequeJournal(client,user.userId,id,b.chequeDate,`Supplier cheque issued ${b.chequeNumber}`,[{glAccountId:ap,debit:amount,credit:0,partyType:'VENDOR',partyId,memo:'Supplier paid by cheque'},{glAccountId:chOut,debit:0,credit:amount,memo:'Cheque issued'}]);
  await client.query('UPDATE cheques SET journal_id=$2 WHERE id=$1',[id,journalId]);
  await linkChequeJournal(client,id,journalId,'REGISTERED',user.userId);
  await allocateChequeFIFO(client,direction,partyId,id,amount,user.userId,b.chequeDate,b.cashBankAccountId,journalId);
  await client.query(`INSERT INTO cheque_status_history (cheque_id,old_status,new_status,changed_by,remarks) VALUES ($1,NULL,$2,$3,$4)`,[id,result.rows[0].status,user.userId,String(b.remarks||'').trim()||'Cheque registered and accounting posted']);
  await client.query('COMMIT'); return NextResponse.json({cheque:{...result.rows[0],journal_id:journalId}},{status:201});
 } catch(error) { await client.query('ROLLBACK').catch(()=>{}); return fail(error); } finally { client.release(); }
}

async function PATCHImpl(req: NextRequest) {
 const client=await pool.connect();
 try {
  const user=await requirePermission('cheques','edit'); const b=await req.json(); if(!b.id||!['DEPOSITED','CLEARED','BOUNCED','CANCELLED'].includes(b.status)) throw new Error('Select a valid cheque and next status.');
  const transitionReason=String(b.reason||'').trim(); if(['BOUNCED','CANCELLED'].includes(b.status)&&transitionReason.length<5) throw new Error('A clear reason of at least 5 characters is required to bounce or cancel a cheque.');
  await client.query('BEGIN');
  const accountingDate=(await client.query('SELECT CURRENT_DATE::text AS date')).rows[0].date as string;
  const found=await client.query('SELECT * FROM cheques WHERE id=$1 FOR UPDATE',[b.id]); if(!found.rowCount) throw new Error('Cheque record not found.'); const row=found.rows[0];
  if(!transitions[row.direction]?.includes(`${row.status}:${b.status}`)) throw new Error(`Status cannot change from ${row.status} to ${b.status}.`);
  let settlementJournalId: string|null=null;
  if(b.status==='CLEARED') {
   if(!row.cash_bank_account_id) throw new Error('Link an active Cash/Bank account before clearing this cheque.');
   const account=await client.query('SELECT id,gl_account_id,account_type FROM cash_bank_accounts WHERE id=$1 AND is_active FOR UPDATE',[row.cash_bank_account_id]); if(!account.rowCount) throw new Error('Linked Cash/Bank account is not active.'); if(account.rows[0].account_type!=='BANK') throw new Error('Cheque clearance must use a Bank account, not Cash in Hand.');
   const bankGl=account.rows[0].gl_account_id, amount=Number(row.amount), chIn=await glId(client,'1400'), chOut=await glId(client,'2200');
   const date=accountingDate;
   settlementJournalId=row.direction==='INWARD'
    ? await postChequeJournal(client,user.userId,row.id,date,`Inward cheque cleared ${row.cheque_number}`,[{glAccountId:bankGl,debit:amount,credit:0,memo:'Cheque proceeds credited to bank'},{glAccountId:chIn,debit:0,credit:amount,memo:'Clear cheque in hand'}])
    : await postChequeJournal(client,user.userId,row.id,date,`Outward cheque cleared ${row.cheque_number}`,[{glAccountId:chOut,debit:amount,credit:0,memo:'Clear cheque issued'},{glAccountId:bankGl,debit:0,credit:amount,memo:'Cheque paid from bank'}]);
   const balanceDelta=row.direction==='INWARD'?amount:-amount;
   const balanceUpdate=await client.query(`UPDATE cash_bank_accounts SET current_balance=current_balance+$2 WHERE id=$1 AND is_active=TRUE AND ($3::text <> 'OUTWARD' OR current_balance >= $4) RETURNING id`,[row.cash_bank_account_id,balanceDelta,row.direction,amount]);
   if(balanceUpdate.rowCount!==1) throw new Error('Insufficient bank balance or inactive account; outward cheque clearance was stopped.');
   await client.query(`INSERT INTO cash_bank_transactions (tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by) VALUES ($1,$2,$3,$4,$5,$6,'CHEQUE',$7,$8,$9)`,[date,row.direction==='INWARD'?(account.rows[0].account_type==='CASH'?'CASH_RECEIPT':'BANK_RECEIPT'):(account.rows[0].account_type==='CASH'?'CASH_PAYMENT':'BANK_PAYMENT'),row.cash_bank_account_id,amount,row.cheque_number,`${row.direction} cheque cleared`,row.id,settlementJournalId,user.userId]);
  }
  if(b.status==='CANCELLED' || b.status==='BOUNCED') { await reverseChequeFIFO(client,row,user.userId,transitionReason); }
  if(b.status==='CANCELLED') {
   const amount=Number(row.amount), ar=await glId(client,'1100'), ap=await glId(client,'2010'), chIn=await glId(client,'1400'), chOut=await glId(client,'2200'); const date=accountingDate;
   settlementJournalId=row.direction==='INWARD'
    ? await postChequeJournal(client,user.userId,row.id,date,`Cancel received cheque ${row.cheque_number}`,[{glAccountId:ar,debit:amount,credit:0,partyType:'CUSTOMER',partyId:row.customer_id,memo:'Reverse customer cheque receipt'},{glAccountId:chIn,debit:0,credit:amount,memo:'Remove cancelled cheque in hand'}])
    : await postChequeJournal(client,user.userId,row.id,date,`Cancel issued cheque ${row.cheque_number}`,[{glAccountId:chOut,debit:amount,credit:0,memo:'Reverse cheque issued'},{glAccountId:ap,debit:0,credit:amount,partyType:'VENDOR',partyId:row.vendor_id,memo:'Restore supplier payable'}]);
  }
  if(b.status==='BOUNCED') {
   const amount=Number(row.amount), ar=await glId(client,'1100'), ap=await glId(client,'2010'), chIn=await glId(client,'1400'), chOut=await glId(client,'2200'); const date=accountingDate;
   settlementJournalId=row.direction==='INWARD'
    ? await postChequeJournal(client,user.userId,row.id,date,`Bounced customer cheque ${row.cheque_number}`,[{glAccountId:ar,debit:amount,credit:0,partyType:'CUSTOMER',partyId:row.customer_id,memo:'Restore customer receivable after bounce'},{glAccountId:chIn,debit:0,credit:amount,memo:'Remove bounced cheque from hand'}])
    : await postChequeJournal(client,user.userId,row.id,date,`Bounced supplier cheque ${row.cheque_number}`,[{glAccountId:chOut,debit:amount,credit:0,memo:'Reverse issued cheque liability'},{glAccountId:ap,debit:0,credit:amount,partyType:'VENDOR',partyId:row.vendor_id,memo:'Restore supplier payable after bounce'}]);
  }
  // A bounced/cancelled cheque reverses its original registration journal as well as
  // the linked party allocation bridge. Keep the original journal out of posted GL.
  if(b.status==='CANCELLED' || b.status==='BOUNCED') {
   if(!row.journal_id || !settlementJournalId) throw new Error('Original cheque journal or reversal journal is missing; cheque reversal stopped.');
   const originalJournal=await client.query(`UPDATE journal_entries SET status='REVERSED',reversed_by_id=$1 WHERE id=$2 AND status='POSTED'`,[settlementJournalId,row.journal_id]);
   if(originalJournal.rowCount!==1) throw new Error('Original cheque journal is missing or already reversed; cheque reversal stopped.');
  }
  const updated=await client.query('UPDATE cheques SET status=$2,updated_at=NOW() WHERE id=$1 RETURNING *',[b.id,b.status]);
  if(settlementJournalId) await linkChequeJournal(client,b.id,settlementJournalId,b.status,user.userId);
  await client.query(`INSERT INTO cheque_status_history (cheque_id,old_status,new_status,changed_by,remarks) VALUES ($1,$2,$3,$4,$5)`,[b.id,row.status,b.status,user.userId,transitionReason || String(b.remarks||'').trim() || (b.status==='CLEARED'?'Accounting settlement posted':'Status updated')]);
  await client.query('COMMIT'); return NextResponse.json({cheque:updated.rows[0],settlementJournalId});
 } catch(error) { await client.query('ROLLBACK').catch(()=>{}); return fail(error); } finally { client.release(); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
export const PATCH = withRequestDatabaseMode(PATCHImpl);
