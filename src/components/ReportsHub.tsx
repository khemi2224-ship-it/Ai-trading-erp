import Link from 'next/link';

const reports = [
  { href: '/audit-dashboard', title: 'Reconciliation Audit Dashboard', detail: 'Central view of stock, cash/bank, customer/vendor and damage write-off reconciliation exceptions.' },
  { href: '/dsr', title: 'Daily Sales Report (DSR)', detail: 'Date-wise party sales grouped by Order Booker, with returns, damage and discounts.' },
  { href: '/ageing', title: 'Customer & Supplier Ageing', detail: 'Outstanding customer receivables and supplier payables by invoice age.' },
  { href: '/profit-loss', title: 'Profit & Loss', detail: 'Income and expenses for a selected date range.' },
  { href: '/trial-balance', title: 'Trial Balance', detail: 'Debit and credit balances for the selected date.' },
  { href: '/balance-sheet', title: 'Balance Sheet', detail: 'Assets, liabilities and equity as at a selected date.' },
  { href: '/general-ledger', title: 'General Ledger', detail: 'Account-wise transaction history and running balances.' },
  { href: '/cash-book', title: 'Cash Book', detail: 'Cash and bank receipts, payments and balances.' },
  { href: '/bank-reconciliation', title: 'Bank Reconciliation', detail: 'ERP bank transactions matched against bank statements.' },
];

export default function ReportsHub() {
  return <div className="module-grid">{reports.map((report) => <article className="notice-card" key={report.href}>
    <h2>{report.title}</h2><p>{report.detail}</p><Link className="primary-button" href={report.href}>Open Report</Link>
  </article>)}</div>;
}
