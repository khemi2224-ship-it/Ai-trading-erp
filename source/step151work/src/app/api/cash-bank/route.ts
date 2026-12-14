import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function dateOrNull(value:string|null){
 if(!value)return null;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Dates must use YYYY-MM-DD.');
 const [year,month,day]=value.split('-').map(Number);
 const parsed=new Date(`${value}T00:00:00.000Z`);
 if(Number.isNaN(parsed.getTime())||parsed.getUTCFullYear()!==year||parsed.getUTCMonth()+1!==month||parsed.getUTCDate()!==day)
  throw new Error('Dates must be real calendar dates in YYYY-MM-DD format.');
 return value;
}
async function GETImpl(req:NextRequest){
 try{
  await requirePermission('cash-bank','view');
  const from=dateOrNull(req.nextUrl.searchParams.get('from'));
  const to=dateOrNull(req.nextUrl.searchParams.get('to'));
  const accountId=req.nextUrl.searchParams.get('accountId');
  if(from&&to&&from>to)throw new Error('From date cannot be later than To date.');
  const {rows:accounts}=await pool.query(
   `SELECT c.id,c.account_name,c.account_type,c.bank_name,c.account_number,c.opening_balance,c.current_balance,
           coa.code AS gl_code,coa.name AS gl_account
    FROM cash_bank_accounts c JOIN chart_of_accounts coa ON coa.id=c.gl_account_id
    WHERE c.is_active=TRUE AND ($1::uuid IS NULL OR c.id=$1::uuid)
    ORDER BY c.account_type,c.account_name`,[accountId||null]
  );
  const {rows:transactions}=await pool.query(
   `SELECT t.id,t.tx_date,t.tx_type,t.cash_bank_account_id,c.account_name,t.amount,t.reference_number,t.description,t.source_type,t.source_id,t.journal_id
    FROM cash_bank_transactions t JOIN cash_bank_accounts c ON c.id=t.cash_bank_account_id
    WHERE ($1::date IS NULL OR t.tx_date >= $1::date) AND ($2::date IS NULL OR t.tx_date <= $2::date)
      AND ($3::uuid IS NULL OR t.cash_bank_account_id=$3::uuid)
    ORDER BY t.tx_date DESC,t.created_at DESC`,[from,to,accountId||null]
  );
  return NextResponse.json({accounts,transactions,totalCash:accounts.filter((a:any)=>a.account_type==='CASH').reduce((s:number,a:any)=>s+Number(a.current_balance),0),totalBank:accounts.filter((a:any)=>a.account_type==='BANK').reduce((s:number,a:any)=>s+Number(a.current_balance),0)});
 }catch(e){const status=e instanceof AuthError?e.status:400;return NextResponse.json({error:e instanceof Error?e.message:'Unable to load Cash & Bank.'},{status});}
}

export const GET = withRequestDatabaseMode(GETImpl);
