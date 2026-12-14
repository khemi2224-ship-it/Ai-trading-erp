-- STEP126: append-only history for audit exception review cases.
-- Every case creation and status transition is recorded automatically by PostgreSQL.
CREATE TABLE IF NOT EXISTS public.audit_exception_review_events (
  id BIGSERIAL PRIMARY KEY,
  review_id UUID NOT NULL REFERENCES public.audit_exception_reviews(id) ON DELETE RESTRICT,
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('CREATED','APPROVED','REJECTED','RESOLVED','UPDATED')),
  actor_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  before_state JSONB,
  after_state JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_audit_review_events_review_time
  ON public.audit_exception_review_events(review_id, occurred_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_review_events_actor_time
  ON public.audit_exception_review_events(actor_user_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.capture_audit_exception_review_event()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  actor UUID;
  event_name VARCHAR(30);
BEGIN
  IF TG_OP = 'INSERT' THEN
    actor := NEW.submitted_by;
    event_name := 'CREATED';
    INSERT INTO public.audit_exception_review_events(review_id,event_type,actor_user_id,after_state)
    VALUES (NEW.id,event_name,actor,jsonb_build_object(
      'status',NEW.status,'check_code',NEW.check_code,'source_record_id',NEW.source_record_id,
      'document_number',NEW.document_number,'severity',NEW.severity,'snapshot',NEW.snapshot,
      'submitted_by',NEW.submitted_by,'submitted_at',NEW.submitted_at));
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status='APPROVED' THEN event_name := 'APPROVED'; actor := NEW.reviewed_by;
    ELSIF NEW.status='REJECTED' THEN event_name := 'REJECTED'; actor := NEW.reviewed_by;
    ELSIF NEW.status='RESOLVED' THEN event_name := 'RESOLVED'; actor := NEW.resolved_by;
    ELSE event_name := 'UPDATED'; actor := COALESCE(NEW.reviewed_by,NEW.resolved_by,NEW.submitted_by);
    END IF;
  ELSE
    event_name := 'UPDATED'; actor := COALESCE(NEW.reviewed_by,NEW.resolved_by,NEW.submitted_by);
  END IF;

  INSERT INTO public.audit_exception_review_events(review_id,event_type,actor_user_id,before_state,after_state)
  VALUES (NEW.id,event_name,actor,
    jsonb_build_object('status',OLD.status,'decision_note',OLD.decision_note,'reviewed_by',OLD.reviewed_by,'reviewed_at',OLD.reviewed_at,'resolved_by',OLD.resolved_by,'resolved_at',OLD.resolved_at),
    jsonb_build_object('status',NEW.status,'decision_note',NEW.decision_note,'reviewed_by',NEW.reviewed_by,'reviewed_at',NEW.reviewed_at,'resolved_by',NEW.resolved_by,'resolved_at',NEW.resolved_at));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_exception_review_event_history ON public.audit_exception_reviews;
CREATE TRIGGER trg_audit_exception_review_event_history
AFTER INSERT OR UPDATE ON public.audit_exception_reviews
FOR EACH ROW EXECUTE FUNCTION public.capture_audit_exception_review_event();

-- Reject attempts to rewrite or erase the event log, including by application code.
CREATE OR REPLACE FUNCTION public.prevent_audit_exception_review_event_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit review event history is append-only.';
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_exception_review_events_immutable ON public.audit_exception_review_events;
CREATE TRIGGER trg_audit_exception_review_events_immutable
BEFORE UPDATE OR DELETE ON public.audit_exception_review_events
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_exception_review_event_mutation();
