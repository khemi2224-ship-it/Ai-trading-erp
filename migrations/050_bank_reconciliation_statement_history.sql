-- STEP146: retain an auditable statement header and exact reconciled transaction set.
CREATE TABLE IF NOT EXISTS bank_reconciliation_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cash_bank_account_id UUID NOT NULL REFERENCES cash_bank_accounts(id) ON DELETE RESTRICT,
  period_from DATE NOT NULL,
  period_to DATE NOT NULL,
  statement_opening NUMERIC(15,2) NOT NULL,
  statement_closing NUMERIC(15,2) NOT NULL,
  selected_movement NUMERIC(15,2) NOT NULL,
  difference NUMERIC(15,2) NOT NULL DEFAULT 0,
  reconciled_count INTEGER NOT NULL CHECK (reconciled_count > 0),
  reconciled_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reconciled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (period_from <= period_to),
  CHECK (ABS(difference) <= 0.01),
  CHECK (ABS(statement_closing - statement_opening - selected_movement - difference) <= 0.01),
  UNIQUE (cash_bank_account_id, period_from, period_to)
);
CREATE TABLE IF NOT EXISTS bank_reconciliation_statement_items (
  statement_id UUID NOT NULL REFERENCES bank_reconciliation_statements(id) ON DELETE RESTRICT,
  cash_bank_transaction_id UUID NOT NULL UNIQUE REFERENCES cash_bank_transactions(id) ON DELETE RESTRICT,
  PRIMARY KEY (statement_id, cash_bank_transaction_id)
);
CREATE INDEX IF NOT EXISTS idx_bank_reconciliation_statements_account_period
  ON bank_reconciliation_statements(cash_bank_account_id, period_from, period_to, reconciled_at DESC);
