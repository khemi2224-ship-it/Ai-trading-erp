-- STEP140: link registered cheques to normal party receipt/payment allocation records.
ALTER TABLE cheques
  ADD COLUMN IF NOT EXISTS unallocated_advance NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (unallocated_advance >= 0);
ALTER TABLE customer_receipts
  ADD COLUMN IF NOT EXISTS cheque_id UUID UNIQUE REFERENCES cheques(id) ON DELETE RESTRICT;
ALTER TABLE vendor_payments
  ADD COLUMN IF NOT EXISTS cheque_id UUID UNIQUE REFERENCES cheques(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_customer_receipts_cheque ON customer_receipts(cheque_id) WHERE cheque_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_vendor_payments_cheque ON vendor_payments(cheque_id) WHERE cheque_id IS NOT NULL;
