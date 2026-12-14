import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { randomUUID } from 'crypto';
import { postJournalEntry } from '@/lib/accounting';

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear()===y && date.getUTCMonth()===m-1 && date.getUTCDate()===d;
}
function errorResponse(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Journal voucher failed.' }, { status });
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('journal-vouchers', 'view');
    const from=req.nextUrl.searchParams.get('from'), to=req.nextUrl.searchParams.get('to');
    if(from&&!validDate(from)) throw new Error('From date must be a real YYYY-MM-DD date.');
    if(to&&!validDate(to)) throw new Error('To date must be a real YYYY-MM-DD date.');
    if(from&&to&&from>to) throw new Error('From date cannot be later than To date.');
    const [accounts,vouchers]=await Promise.all([
      pool.query(`SELECT id,code,name,account_type FROM chart_of_accounts WHERE is_active=TRUE ORDER BY code`),
      pool.query(`SELECT v.id,v.voucher_number,v.voucher_date,v.description,v.status,v.created_at,
        COALESCE(SUM(l.debit),0)::numeric(15,2) AS total_debit,COUNT(l.id)::int AS line_count
        FROM journal_vouchers v LEFT JOIN journal_lines l ON l.journal_id=v.journal_id
        WHERE ($1::date IS NULL OR v.voucher_date >= $1::date) AND ($2::date IS NULL OR v.voucher_date <= $2::date)
        GROUP BY v.id ORDER BY v.voucher_date DESC,v.created_at DESC LIMIT 300`,[from||null,to||null])
    ]);
    return NextResponse.json({accounts:accounts.rows,vouchers:vouchers.rows});
  } catch(error) { return errorResponse(error); }
}

async function POSTImpl(req: NextRequest) {
  const client=await pool.connect();
  try {
    const user=await requirePermission('journal-vouchers','create');
    const b=await req.json();
    if(!validDate(b.voucherDate)) throw new Error('Enter a real voucher date.');
    const description=String(b.description||'').trim();
    if(!description) throw new Error('Voucher description is required.');
    if(!Array.isArray(b.lines)||b.lines.length<2) throw new Error('At least two journal lines are required.');
    if(b.lines.length>100) throw new Error('A voucher cannot contain more than 100 lines.');
    const lines=b.lines.map((line:any)=>({glAccountId:Number(line.glAccountId),debit:Number(line.debit||0),credit:Number(line.credit||0),memo:String(line.memo||'').trim()||undefined}));
    for(const line of lines){
      if(!Number.isInteger(line.glAccountId)||line.glAccountId<=0) throw new Error('Select a valid Chart of Accounts entry for every line.');
      if(!Number.isFinite(line.debit)||!Number.isFinite(line.credit)||line.debit<0||line.credit<0) throw new Error('Debit and Credit must be valid non-negative amounts.');
      if((line.debit>0)===(line.credit>0)) throw new Error('Each line must contain either Debit or Credit, not both.');
    }
    const debit=Number(lines.reduce((s:number,l:any)=>s+l.debit,0).toFixed(2));
    const credit=Number(lines.reduce((s:number,l:any)=>s+l.credit,0).toFixed(2));
    if(debit<=0||Math.abs(debit-credit)>0.005) throw new Error(`Voucher is not balanced. Debit PKR ${debit.toFixed(2)} must equal Credit PKR ${credit.toFixed(2)}.`);
    await client.query('BEGIN');
    const ids=[...new Set(lines.map((l:any)=>l.glAccountId))];
    const active=await client.query('SELECT id FROM chart_of_accounts WHERE is_active=TRUE AND id=ANY($1::int[]) FOR SHARE',[ids]);
    if(active.rowCount!==ids.length) throw new Error('One or more selected accounts are inactive or unavailable.');
    const temporaryNumber=`PENDING-${randomUUID()}`;
    const inserted=await client.query(`INSERT INTO journal_vouchers(voucher_number,voucher_date,description,created_by) VALUES($1,$2,$3,$4) RETURNING id,voucher_number`,[temporaryNumber,b.voucherDate,description,user.userId]);
    const voucher=inserted.rows[0];
    const journalId=await postJournalEntry(client,{entryDate:b.voucherDate,sourceType:'JOURNAL_VOUCHER',sourceId:voucher.id,description,createdBy:user.userId,lines});
    const journalNumber=await client.query('SELECT entry_number FROM journal_entries WHERE id=$1',[journalId]);
    if(!journalNumber.rows.length) throw new Error('Posted journal entry number could not be retrieved.');
    voucher.voucher_number=journalNumber.rows[0].entry_number;
    await client.query('UPDATE journal_vouchers SET voucher_number=$2,journal_id=$3 WHERE id=$1',[voucher.id,voucher.voucher_number,journalId]);
    await client.query('COMMIT');
    return NextResponse.json({voucher:{...voucher,journalId,totalDebit:debit,totalCredit:credit},message:'Balanced journal voucher posted successfully.'},{status:201});
  } catch(error) { await client.query('ROLLBACK').catch(()=>{}); return errorResponse(error); }
  finally { client.release(); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
