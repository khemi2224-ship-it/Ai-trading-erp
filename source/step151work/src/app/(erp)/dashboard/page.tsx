import { pool } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { runWithDatabaseMode } from '@/lib/db';
import { resolveRequestDatabaseMode } from '@/lib/database-mode-session';

async function safeCount(sql:string):Promise<string>{try{const {rows}=await pool.query(sql);return Number(rows[0]?.count??0).toLocaleString('en-PK');}catch{return '—';}}
async function safeSum(sql:string):Promise<string>{try{const {rows}=await pool.query(sql);return Number(rows[0]?.amount??0).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2});}catch{return '—';}}
export default async function DashboardPage(){
 const user=await getSessionUser();
 const databaseMode=await resolveRequestDatabaseMode();
 const [customers,products,sales,purchases,cash,bank]=await runWithDatabaseMode(databaseMode,()=>Promise.all([
  safeCount('SELECT count(*) AS count FROM customers WHERE is_active=true'),safeCount('SELECT count(*) AS count FROM products WHERE is_active=true'),
  safeSum("SELECT coalesce(sum(net_amount),0) AS amount FROM sales_invoices WHERE status='POSTED' AND invoice_date=CURRENT_DATE"),
  safeSum("SELECT coalesce(sum(net_amount),0) AS amount FROM purchase_invoices WHERE status='POSTED' AND purchase_date=CURRENT_DATE"),
  safeSum("SELECT coalesce(sum(current_balance),0) AS amount FROM cash_bank_accounts WHERE is_active=true AND account_type='CASH'"),
  safeSum("SELECT coalesce(sum(current_balance),0) AS amount FROM cash_bank_accounts WHERE is_active=true AND account_type='BANK'")
 ]));
 const cards=[['Active Customers',customers],['Active Products',products],['Today Sales (PKR)',sales],['Today Purchases (PKR)',purchases],['Cash in Hand (PKR)',cash],['Bank Balance (PKR)',bank]];
 return <><div className="page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Welcome, {user?.fullName}</h1><p className="muted">Your business position at a glance.</p></div><span className="date-chip">{new Date().toLocaleDateString('en-PK',{day:'2-digit',month:'short',year:'numeric'})}</span></div><div className="stats-grid">{cards.map(([label,value])=><article className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div><div className="notice-card"><h2>Accounting control</h2><p>Cash and bank accounts are designed to link with the Chart of Accounts. Do not enter opening balances until the account setup and opening journal have been checked.</p></div></>;
}
