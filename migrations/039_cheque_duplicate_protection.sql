-- Step 39: prevent duplicate cheque registrations even under concurrent requests.
-- Run after reviewing the preflight query; existing duplicates must be resolved first.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM cheques
    GROUP BY direction, lower(btrim(cheque_number)), lower(btrim(bank_name))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate cheque records exist. Resolve duplicates before applying migration 039.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_cheques_direction_number_bank_normalized
  ON cheques (direction, lower(btrim(cheque_number)), lower(btrim(bank_name)));
