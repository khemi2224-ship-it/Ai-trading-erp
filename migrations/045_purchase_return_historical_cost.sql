-- STEP133: preserve the inventory cost recorded when a purchase was posted.
-- Historical rows use the invoice discount allocated proportionally to each gross line.
-- This reconstructs the historical effective unit cost to two-decimal line precision.
ALTER TABLE public.purchase_invoice_items
  ADD COLUMN IF NOT EXISTS unit_cost_at_purchase NUMERIC(15,4);

UPDATE public.purchase_invoice_items pii
   SET unit_cost_at_purchase = CASE
     WHEN pii.quantity > 0 THEN ROUND(
       (pii.gross_amount - ROUND(
         pi.manual_discount * pii.gross_amount / NULLIF(pi.gross_amount, 0), 2
       )) / pii.quantity, 4
     )
     ELSE 0
   END
  FROM public.purchase_invoices pi
 WHERE pi.id = pii.purchase_invoice_id
   AND pii.unit_cost_at_purchase IS NULL;

ALTER TABLE public.purchase_invoice_items
  ALTER COLUMN unit_cost_at_purchase SET DEFAULT 0,
  ALTER COLUMN unit_cost_at_purchase SET NOT NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'purchase_invoice_items_unit_cost_at_purchase_nonnegative') THEN
    ALTER TABLE public.purchase_invoice_items
      ADD CONSTRAINT purchase_invoice_items_unit_cost_at_purchase_nonnegative
      CHECK (unit_cost_at_purchase >= 0);
  END IF;
END $$;
