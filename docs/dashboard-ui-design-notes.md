# AI TRADING ERP Dashboard UI — Design Notes

## Design direction
- Pakistani green and white identity, with crescent/star motif.
- Desktop-first dashboard that adapts to mobile widths.
- Main screen sections: KPI cards, sales trend, receivables ageing, quick actions, inventory alerts, cheque status, and Order Booker DSR.
- Sidebar labels represent ERP module navigation.

## Current scope
This branch provides a visual dashboard prototype. KPI values and chart/table entries are demonstration placeholders; they are not connected to live PostgreSQL data. Module navigation currently highlights the selected menu item rather than loading complete module pages.

## Invoice
Invoice visual layout remains untouched pending the user's supplied reference design. QR payments and Chart of Accounts payment-method integration are not included in this dashboard UI step.

## Validation
A GitHub Actions workflow at .github/workflows/dashboard-build.yml runs npm ci and npm run build for dashboard branch pushes and relevant pull requests.
