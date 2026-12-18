-- Step 38: apply existing customer/supplier advances to open invoices without moving cash.
CREATE TABLE IF NOT EXISTS advance_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  adjustment_number VARCHAR(40) UNIQUE NOT NULL,
  adjustment_date DATE NOT NULL,
  party_type VARCHAR(10) NOT NULL CHECK (party_type IN ('CUSTOMER','VENDOR')),
  customer_id UUID REFERENCES customers(id),
  vendor_id UUID REFERENCES vendors(id),
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  journal_id UUID REFERENCES journal_entries(id),
  remarks TEXT,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((party_type='CUSTOMER' AND customer_id IS NOT NULL AND vendor_id IS NULL) OR (party_type='VENDOR' AND vendor_id IS NOT NULL AND customer_id IS NULL))
);
CREATE TABLE IF NOT EXISTS advance_adjustment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  adjustment_id UUID NOT NULL REFERENCES advance_adjustments(id) ON DELETE CASCADE,
  sales_invoice_id UUID REFERENCES sales_invoices(id),
  purchase_invoice_id UUID REFERENCES purchase_invoices(id),
  allocated_amount NUMERIC(15,2) NOT NULL CHECK (allocated_amount > 0),
  remaining_after NUMERIC(15,2) NOT NULL CHECK (remaining_after >= 0),
  CHECK ((sales_invoice_id IS NOT NULL AND purchase_invoice_id IS NULL) OR (purchase_invoice_id IS NOT NULL AND sales_invoice_id IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_advance_adjustments_party_date ON advance_adjustments(party_type, adjustment_date, created_at);
INSERT INTO document_sequences(doc_type,prefix,last_number) VALUES('ADVANCE_ADJUSTMENT','AA-',0) ON CONFLICT(doc_type) DO NOTHING;
