# Step 26 — Balance Sheet

Added a Balance Sheet API and screen. The report is date-based and uses posted journal entries only. It groups active Chart of Accounts balances into Assets, Liabilities and Equity, and adds cumulative current-period earnings (revenue less expenses through the selected date) to equity. The screen displays section totals and the difference between total assets and liabilities plus equity.

## Important accounting limitation
This report derives balances from posted journal lines. It does not yet incorporate unposted opening balances or independently reconcile subsidiary ledgers to control accounts. Verify the chart-of-accounts classifications and all opening journal entries before relying on this report. Build and PostgreSQL integration tests remain outstanding.
