CREATE TABLE IF NOT EXISTS cash_adjustment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  closing_id UUID NOT NULL UNIQUE REFERENCES daily_cash_closings(id) ON DELETE RESTRICT,
  amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
  adjustment_type VARCHAR(12) NOT NULL CHECK (adjustment_type IN ('SHORTAGE','SURPLUS')),
  reason TEXT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  requested_by UUID NOT NULL REFERENCES users(id), approved_by UUID REFERENCES users(id),
  approved_gl_account_id INT REFERENCES chart_of_accounts(id), journal_id UUID REFERENCES journal_entries(id),
  decision_note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), decided_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cash_adjustment_requests_status ON cash_adjustment_requests(status, created_at DESC);
