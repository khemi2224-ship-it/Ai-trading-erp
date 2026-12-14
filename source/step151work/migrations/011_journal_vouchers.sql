CREATE TABLE IF NOT EXISTS journal_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_number VARCHAR(40) UNIQUE NOT NULL,
  voucher_date DATE NOT NULL,
  description TEXT NOT NULL,
  journal_id UUID REFERENCES journal_entries(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED','REVERSED')),
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_journal_vouchers_date ON journal_vouchers(voucher_date DESC);
