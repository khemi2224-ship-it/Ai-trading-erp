-- Step 52: normalize invoice balances.
-- Historical credited_amount stored the original unpaid balance, not credit notes.
-- Preserve that original paid portion, clear the old due snapshot, and thereafter
-- use credited_amount only for posted sales/purchase returns.
BEGIN;

ALTER TABLE sales_invoices ADD COLUMN IF NOT EXISTS initial_paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0;
ALTER TABLE purchase_invoices ADD COLUMN IF NOT EXISTS initial_paid_amount NUMERIC(15,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS erp_migration_history (
  migration_key VARCHAR(120) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM erp_migration_history WHERE migration_key='040_invoice_credit_and_ageing_fix') THEN
    UPDATE sales_invoices
    SET initial_paid_amount = GREATEST(0, net_amount - credited_amount), credited_amount = 0
    WHERE initial_paid_amount = 0 AND (paid_amount > 0 OR credited_amount > 0);
    UPDATE purchase_invoices
    SET initial_paid_amount = GREATEST(0, net_amount - credited_amount), credited_amount = 0
    WHERE initial_paid_amount = 0 AND (paid_amount > 0 OR credited_amount > 0);
    INSERT INTO erp_migration_history(migration_key) VALUES ('040_invoice_credit_and_ageing_fix');
  END IF;
END $$;

DO $$
DECLARE c RECORD;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid='sales_invoices'::regclass AND contype='c'
             AND pg_get_constraintdef(oid) ILIKE '%paid_amount%credited_amount%'
  LOOP EXECUTE format('ALTER TABLE sales_invoices DROP CONSTRAINT %I', c.conname); END LOOP;
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid='purchase_invoices'::regclass AND contype='c'
             AND pg_get_constraintdef(oid) ILIKE '%paid_amount%credited_amount%'
  LOOP EXECUTE format('ALTER TABLE purchase_invoices DROP CONSTRAINT %I', c.conname); END LOOP;
END $$;

ALTER TABLE sales_invoices DROP CONSTRAINT IF EXISTS sales_invoices_initial_paid_amount_check;
ALTER TABLE sales_invoices ADD CONSTRAINT sales_invoices_initial_paid_amount_check CHECK (initial_paid_amount >= 0 AND initial_paid_amount <= net_amount);
ALTER TABLE sales_invoices DROP CONSTRAINT IF EXISTS sales_invoices_credited_amount_check;
ALTER TABLE sales_invoices ADD CONSTRAINT sales_invoices_credited_amount_check CHECK (credited_amount >= 0 AND credited_amount <= net_amount);
ALTER TABLE purchase_invoices DROP CONSTRAINT IF EXISTS purchase_invoices_initial_paid_amount_check;
ALTER TABLE purchase_invoices ADD CONSTRAINT purchase_invoices_initial_paid_amount_check CHECK (initial_paid_amount >= 0 AND initial_paid_amount <= net_amount);
ALTER TABLE purchase_invoices DROP CONSTRAINT IF EXISTS purchase_invoices_credited_amount_check;
ALTER TABLE purchase_invoices ADD CONSTRAINT purchase_invoices_credited_amount_check CHECK (credited_amount >= 0 AND credited_amount <= net_amount);

COMMIT;
