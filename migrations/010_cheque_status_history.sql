CREATE TABLE IF NOT EXISTS cheque_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cheque_id UUID NOT NULL REFERENCES cheques(id) ON DELETE RESTRICT,
  old_status VARCHAR(20),
  new_status VARCHAR(20) NOT NULL CHECK (new_status IN ('RECEIVED','ISSUED','DEPOSITED','CLEARED','BOUNCED','CANCELLED')),
  changed_by UUID NOT NULL REFERENCES users(id),
  remarks TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cheque_status_history_cheque ON cheque_status_history(cheque_id, changed_at DESC);
