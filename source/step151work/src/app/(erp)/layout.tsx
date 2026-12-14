import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, getUserPermissionsMap } from '@/lib/auth';
import { getCompanyBranding } from '@/lib/branding';
import DatabaseModeControl from '@/components/DatabaseModeControl';
import { runWithDatabaseMode } from '@/lib/db';
import { resolveRequestDatabaseMode } from '@/lib/database-mode-session';

const nav = [
  ['dashboard','Dashboard'],['customers','Customers'],['vendors','Suppliers'],['order-bookers','Order Bookers'],['salesmen','Salesmen'],['vehicles','Vehicles'],['inventory','Inventory'],['stock-operations','Stock Transfer / Adjustment'],
  ['sales','Sales'],['sales-returns','Sales Returns'],['purchases','Purchases'],['purchase-returns','Purchase Returns'],
  ['cash-bank','Cash & Bank'],['cash-book','Cash Book'],['daily-cash-closing','Daily Cash Closing'],['cash-adjustments','Cash Difference Approval'],['bank-reconciliation','Bank Reconciliation'],['cheques','Cheque Book'],['expenses','Expenses'],['receipts','Receipts'],['payments','Payments'],
  ['audit-dashboard','Audit Dashboard'],['audit','Audit Reviews'],['activity-history','Activity History'],['ageing','Ageing'],['advance-adjustments','Advance Adjustments'],['salesman-settlements','Salesman Settlement'],['dsr','DSR'],['profit-loss','Profit & Loss'],['reports','Reports'],['settings','Settings'],
];
export default async function ErpLayout({children}:{children:React.ReactNode}) {
  const user = await getSessionUser(); if (!user) redirect('/login');
  const databaseMode = await resolveRequestDatabaseMode();
  const branding = await runWithDatabaseMode(databaseMode, () => getCompanyBranding());
  const permissionMap = await getUserPermissionsMap(user.userId, user.roleCode);
  const visibleNav = nav.filter(([href]) => href === 'dashboard' || permissionMap.isSuperAdmin || permissionMap.modules[href === 'audit-dashboard' ? 'general-ledger' : href]?.view === true);
  return <div className="erp-shell"><aside className="sidebar"><div className="sidebar-brand"><b>{branding.softwareName}</b><span>{branding.companyName}</span></div><nav>{visibleNav.map(([href,label])=><Link key={href} href={href==='dashboard'?'/dashboard':`/${href}`}>{label}</Link>)}</nav><div className="sidebar-user"><b>{user.fullName}</b><span>{user.roleCode.replaceAll('_',' ')}</span><form action="/api/auth/logout" method="post"><button formAction="/api/auth/logout">Sign out</button></form></div></aside><main className="main-area"><header className="topbar"><div><b>{branding.companyName}</b><span>{branding.softwareName} · Business Management</span></div><span>{user.fullName}</span>{user.roleCode === 'SUPER_ADMIN' ? <DatabaseModeControl/> : null}</header><section className="page-content">{children}</section></main></div>;
}
