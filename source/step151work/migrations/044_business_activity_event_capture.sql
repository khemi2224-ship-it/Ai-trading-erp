-- STEP128: capture business-table INSERT/UPDATE/DELETE activity in PostgreSQL.
-- Actor identity is taken from transaction-local app.user_id/app.user_name when
-- supplied; otherwise the row's created_by/updated_by/etc. is used where possible.
CREATE TABLE IF NOT EXISTS public.business_activity_events (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name VARCHAR(150) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id TEXT NOT NULL,
  action_type VARCHAR(20) NOT NULL CHECK (action_type IN ('INSERT','UPDATE','DELETE')),
  before_state JSONB,
  after_state JSONB,
  transaction_id BIGINT NOT NULL DEFAULT txid_current()
);
CREATE INDEX IF NOT EXISTS idx_business_activity_time
  ON public.business_activity_events(occurred_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_business_activity_actor_time
  ON public.business_activity_events(actor_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_business_activity_entity_time
  ON public.business_activity_events(entity_type, entity_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.capture_business_activity_event()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  row_state JSONB;
  old_state JSONB;
  actor_text TEXT;
  actor_id UUID;
  actor_label TEXT;
  entity_key TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    row_state := to_jsonb(NEW);
    old_state := NULL;
  ELSIF TG_OP = 'UPDATE' THEN
    row_state := to_jsonb(NEW);
    old_state := to_jsonb(OLD);
    IF row_state IS NOT DISTINCT FROM old_state THEN RETURN NEW; END IF;
  ELSE
    row_state := NULL;
    old_state := to_jsonb(OLD);
  END IF;

  -- Never copy credential material into the history stream.
  IF row_state IS NOT NULL THEN row_state := row_state - ARRAY['password_hash','reset_token','access_token','refresh_token','secret','api_key']; END IF;
  IF old_state IS NOT NULL THEN old_state := old_state - ARRAY['password_hash','reset_token','access_token','refresh_token','secret','api_key']; END IF;

  actor_text := NULLIF(current_setting('app.user_id', TRUE), '');
  IF actor_text IS NULL THEN
    actor_text := COALESCE(
      row_state->>'created_by', row_state->>'updated_by', row_state->>'modified_by',
      row_state->>'approved_by', row_state->>'posted_by', row_state->>'closed_by',
      old_state->>'created_by', old_state->>'updated_by', old_state->>'modified_by',
      old_state->>'approved_by', old_state->>'posted_by', old_state->>'closed_by'
    );
  END IF;
  IF actor_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    actor_id := actor_text::UUID;
  ELSE
    actor_id := NULL;
  END IF;

  actor_label := NULLIF(current_setting('app.user_name', TRUE), '');
  IF actor_label IS NULL AND actor_id IS NOT NULL THEN
    SELECT full_name INTO actor_label FROM public.users WHERE id = actor_id;
  END IF;
  actor_label := COALESCE(actor_label, 'System / Unattributed');
  entity_key := COALESCE(row_state->>'id', old_state->>'id', md5(COALESCE(row_state, old_state)::TEXT));

  INSERT INTO public.business_activity_events(
    actor_user_id, actor_name, entity_type, entity_id, action_type, before_state, after_state
  ) VALUES (
    actor_id, actor_label, UPPER(TG_TABLE_NAME), entity_key, TG_OP, old_state, row_state
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

-- Attach to the operational masters, documents, stock, cash/bank and accounting tables.
DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'company_settings','users','user_permissions','chart_of_accounts','journal_entries','journal_lines',
    'cash_bank_accounts','cash_bank_transactions','daily_cash_closings',
    'customers','vendors','order_bookers','salesmen','vehicles','categories','units','warehouses','products',
    'warehouse_stock','stock_ledger','stock_transfers','stock_transfer_items','stock_adjustments',
    'sales_invoices','sales_invoice_items','sales_returns','sales_return_items',
    'damage_stock_entries','damage_stock_items','purchase_invoices','purchase_invoice_items',
    'purchase_returns','purchase_return_items','customer_receipts','customer_payment_allocations',
    'vendor_payments','vendor_payment_allocations','salesman_settlements','salesman_settlement_lines',
    'cheques','expense_categories','expenses','attachments'
  ] LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_business_activity_' || table_name, table_name);
      EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.capture_business_activity_event()', 'trg_business_activity_' || table_name, table_name);
    END IF;
  END LOOP;
END;
$$;

-- Activity history is append-only; corrections are represented by later events.
CREATE OR REPLACE FUNCTION public.prevent_business_activity_event_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Business activity event history is append-only.';
END;
$$;
DROP TRIGGER IF EXISTS trg_business_activity_events_immutable ON public.business_activity_events;
CREATE TRIGGER trg_business_activity_events_immutable
BEFORE UPDATE OR DELETE ON public.business_activity_events
FOR EACH ROW EXECUTE FUNCTION public.prevent_business_activity_event_mutation();
