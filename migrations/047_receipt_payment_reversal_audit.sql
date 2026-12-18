-- STEP137: auditable cancellation metadata for atomic receipt/payment reversals.
ALTER TABLE customer_receipts
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE vendor_payments
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

ALTER TABLE customer_receipts
  ADD CONSTRAINT customer_receipts_cancel_audit_check
  CHECK ((status='CANCELLED' AND cancelled_by IS NOT NULL AND cancelled_at IS NOT NULL AND cancellation_reason IS NOT NULL)
      OR status='POSTED') NOT VALID;
ALTER TABLE vendor_payments
  ADD CONSTRAINT vendor_payments_cancel_audit_check
  CHECK ((status='CANCELLED' AND cancelled_by IS NOT NULL AND cancelled_at IS NOT NULL AND cancellation_reason IS NOT NULL)
      OR status='POSTED') NOT VALID;

CREATE INDEX IF NOT EXISTS idx_customer_receipts_cancelled_at ON customer_receipts(cancelled_at) WHERE status='CANCELLED';
CREATE INDEX IF NOT EXISTS idx_vendor_payments_cancelled_at ON vendor_payments(cancelled_at) WHERE status='CANCELLED';
