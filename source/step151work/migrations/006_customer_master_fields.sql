-- Apply once to an existing AI TRADING database before using Customer Master.
BEGIN;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS owner_name VARCHAR(150);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS area VARCHAR(120);
COMMIT;
