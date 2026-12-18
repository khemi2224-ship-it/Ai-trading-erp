-- STEP135: targeted indexes for customer/vendor ageing and reconciliation.
-- Partial indexes keep cancelled/reversed history out of the hot report paths.
CREATE INDEX IF NOT EXISTS idx_sales_returns_invoice_date_posted
  ON sales_returns(original_invoice_id, return_date)
  WHERE status = 'POSTED';

CREATE INDEX IF NOT EXISTS idx_purchase_returns_invoice_date_posted
  ON purchase_returns(original_purchase_id, return_date)
  WHERE status = 'POSTED';

CREATE INDEX IF NOT EXISTS idx_customer_alloc_invoice_receipt_active
  ON customer_payment_allocations(sales_invoice_id, customer_receipt_id)
  WHERE is_reversed = FALSE;

CREATE INDEX IF NOT EXISTS idx_vendor_alloc_purchase_payment_active
  ON vendor_payment_allocations(purchase_invoice_id, vendor_payment_id)
  WHERE is_reversed = FALSE;

CREATE INDEX IF NOT EXISTS idx_customer_receipts_posted_date
  ON customer_receipts(receipt_date, id)
  WHERE status = 'POSTED';

CREATE INDEX IF NOT EXISTS idx_vendor_payments_posted_date
  ON vendor_payments(payment_date, id)
  WHERE status = 'POSTED';

CREATE INDEX IF NOT EXISTS idx_journal_entries_posted_date
  ON journal_entries(entry_date, id)
  WHERE status = 'POSTED';

CREATE INDEX IF NOT EXISTS idx_journal_lines_party_account_journal
  ON journal_lines(party_type, party_id, gl_account_id, journal_id)
  WHERE party_type IN ('CUSTOMER', 'VENDOR');
