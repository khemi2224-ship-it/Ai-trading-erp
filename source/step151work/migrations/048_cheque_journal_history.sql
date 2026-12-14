-- STEP138: retain every cheque accounting journal without overwriting the registration journal pointer.
CREATE TABLE IF NOT EXISTS cheque_journal_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cheque_id UUID NOT NULL REFERENCES cheques(id) ON DELETE RESTRICT,
  journal_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE RESTRICT,
  event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('REGISTERED','CLEARED','BOUNCED','CANCELLED','LEGACY_CURRENT')),
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cheque_id,event_type),
  UNIQUE (journal_id)
);

-- Preserve the currently referenced journal for historical records. Earlier overwritten links cannot be reconstructed.
INSERT INTO cheque_journal_links (cheque_id,journal_id,event_type,created_by)
SELECT ch.id,ch.journal_id,'LEGACY_CURRENT',ch.created_by
FROM cheques ch
WHERE ch.journal_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_cheque_journal_links_cheque_created
  ON cheque_journal_links (cheque_id,created_at);
