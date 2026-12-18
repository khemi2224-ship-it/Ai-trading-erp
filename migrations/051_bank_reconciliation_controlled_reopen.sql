-- STEP147: controlled, reason-based reopening; preserve original statement and item history.
ALTER TABLE bank_reconciliation_statements
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'FINALIZED';
ALTER TABLE bank_reconciliation_statements
  DROP CONSTRAINT IF EXISTS bank_reconciliation_statements_status_check;
ALTER TABLE bank_reconciliation_statements
  ADD CONSTRAINT bank_reconciliation_statements_status_check CHECK (status IN ('FINALIZED','REOPENED'));
ALTER TABLE bank_reconciliation_statements
  DROP CONSTRAINT IF EXISTS bank_reconciliation_statements_cash_bank_account_id_period_from_period_to_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_bank_reconciliation_final_period
  ON bank_reconciliation_statements(cash_bank_account_id,period_from,period_to)
  WHERE status='FINALIZED';

ALTER TABLE bank_reconciliation_statement_items
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE bank_reconciliation_statement_items
  DROP CONSTRAINT IF EXISTS bank_reconciliation_statement_items_cash_bank_transaction_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_bank_reconciliation_active_transaction
  ON bank_reconciliation_statement_items(cash_bank_transaction_id) WHERE is_active=TRUE;

CREATE TABLE IF NOT EXISTS bank_reconciliation_correction_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id UUID NOT NULL REFERENCES bank_reconciliation_statements(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK (action IN ('REOPEN')),
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 10 AND 1000),
  affected_transaction_count INTEGER NOT NULL CHECK (affected_transaction_count > 0),
  performed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bank_reconciliation_correction_events_statement
  ON bank_reconciliation_correction_events(statement_id,performed_at DESC);
