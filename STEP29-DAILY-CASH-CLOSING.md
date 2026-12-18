# Step 29 — Daily Cash Closing

Added a daily cash closing screen and API using the existing `daily_cash_closings` table in `schema.sql`.

- Calculates opening cash from the Cash in Hand account opening balance plus earlier cash/bank transactions.
- Calculates selected-day receipts, payments, and system closing cash.
- Captures physical cash counted, remarks, and signed difference (surplus or shortage).
- Saves one closing per date and Cash in Hand account; the existing unique constraint prevents duplicate closings.
- Uses a row lock on the cash account during save and records the closing user.
- Displays saved closings and the person who closed the day.

**Limitations:** The difference is recorded for review only; it does not automatically post an adjustment to Cash or Profit & Loss. The module uses the existing database table, so no migration is added. Build and live PostgreSQL verification are still required.
