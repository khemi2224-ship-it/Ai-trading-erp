import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, getUserPermissionsMap } from '@/lib/auth';
import { getCompanyBranding } from '@/lib/branding';
import DatabaseModeControl from '@/components/DatabaseModeControl';
import { runWithDatabaseMode } from '@/lib/db';
import { resolveRequestDatabaseMode } from '@/lib/database-mode-session';

type NavItem = [string, string];
const sections: [string, NavItem[]][] = [
  ['Accounts', [
    ['cash-bank','Cash & Bank'],['cash-book','Cash Book'],['daily-cash-closing','Daily Cash Closing'],['cash-adjustments','Cash Difference Approval'],['bank-reconciliation','Bank Reconciliation'],['cheques','Cheque Book'],['expenses','Expenses'],['receipts','Receipts'],['payments','Payments'],['advance-adjustments','Advance Adjustments'],
  ]],
  ['Customers', [['customers','01 Customer Master'],['customer-center','02 Customer Center'],['sales','03 Sales Invoice'],['sales-returns','04 Sales Return'],['customer-ledger','05 Customer Ledger']]],
  ['Inventory', [['inventory','01 Inventory Master'],['purchases','02 Stock In / Purchase'],['sales','03 Stock Out / Sales'],['stock-operations','04 Stock Transfer'],['stock-operations','05 Stock Adjustment']]],
  ['Payroll', [['salesmen','01 Salesmen Master'],['salesman-center','02 Salesman Center'],['order-bookers','03 Order Booker Master'],['order-booker-center','04 Order Booker Center'],['salary-commission','05 Salary / Commission'],['salesman-settlements','06 Salesman Settlement'],['salary-payment','07 Salary Payment'],['payroll-reports','08 Payroll Reports']]],
  ['Setup', [['order-bookers','Order Bookers'],['vehicles','Vehicles'],['settings','Settings']]],
  ['Tools', [['audit-dashboard','Audit Dashboard'],['audit','Audit Reviews'],['activity-history','Activity History']]],
  ['Vendor', [['vendors','Suppliers'],['purchases','Purchases'],['purchase-returns','Purchase Returns']]],
  ['Reports', [['ageing','Ageing Report'],['dsr','Daily Sale Report (DSR)'],['profit-loss','Profit & Loss'],['trial-balance','Trial Balance'],['balance-sheet','Balance Sheet'],['general-ledger','Chart of Accounts & General Ledger'],['reports','Reports Center']]],
  ['Quick Link', [['sales','Sales'],['sales-returns','Sales Returns'],['inventory','Inventory']]],
];
export default async function ErpLayout({children}:{children:React.ReactNode}) {
  const user = await getSessionUser(); if (!user) redirect('/login');
  const databaseMode = await resolveRequestDatabaseMode();
  const branding = await runWithDatabaseMode(databaseMode, () => getCompanyBranding());
  const permissionMap = await getUserPermissionsMap(user.userId, user.roleCode);
  const canView = (href:string) => permissionMap.isSuperAdmin || permissionMap.modules[href === 'audit-dashboard' ? 'general-ledger' : href]?.view === true;
  return <div className="erp-shell"><aside className="sidebar"><div className="sidebar-brand"><b>{branding.softwareName}</b><span>{branding.companyName}</span></div><nav className="sidebar-nav-groups">
    <Link className="sidebar-home-link" href="/dashboard">Dashboard</Link>
    {sections.map(([section,items]) => {
      const visibleItems = items.filter(([href]) => canView(href));
      if (!visibleItems.length) return null;
      return <details className="sidebar-nav-group" key={section}>
        <summary>{section}<span className="sidebar-caret" aria-hidden="true">⌄</span></summary>
        <div className="sidebar-subnav">{visibleItems.map(([href,label])=><Link key={href+label} href={`/${href}`}>{label}</Link>)}</div>
      </details>;
    })}
  </nav><div className="sidebar-user"><b>{user.fullName}</b><span>{user.roleCode.replaceAll('_',' ')}</span><form action="/api/auth/logout" method="post"><button formAction="/api/auth/logout">Sign out</button></form></div></aside><main className="main-area"><header className="topbar"><div><b>{branding.companyName}</b><span>{branding.softwareName} · Business Management</span></div><span>{user.fullName}</span>{user.roleCode === 'SUPER_ADMIN' ? <DatabaseModeControl/> : null}</header><section className="page-content">{children}</section></main></div>;