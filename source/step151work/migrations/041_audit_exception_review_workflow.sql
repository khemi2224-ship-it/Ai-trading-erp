-- STEP124: controlled review workflow for data-integrity exceptions.
-- Cases store a point-in-time snapshot; this workflow never edits source business rows.
CREATE TABLE IF NOT EXISTS public.audit_exception_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  check_code VARCHAR(100) NOT NULL,
  source_record_id VARCHAR(200) NOT NULL,
  document_number VARCHAR(200),
  severity VARCHAR(20) NOT NULL DEFAULT 'WARNING' CHECK (severity IN ('INFO','WARNING','CRITICAL')),
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','RESOLVED')),
  submitted_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by UUID REFERENCES public.users(id) ON DELETE RESTRICT,
  reviewed_at TIMESTAMPTZ,
  decision_note TEXT,
  resolved_by UUID REFERENCES public.users(id) ON DELETE RESTRICT,
  resolved_at TIMESTAMPTZ,
  CONSTRAINT audit_exception_review_decision_consistency CHECK (
    (status = 'PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL AND resolved_by IS NULL AND resolved_at IS NULL)
    OR (status IN ('APPROVED','REJECTED') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND resolved_by IS NULL AND resolved_at IS NULL)
    OR (status = 'RESOLVED' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL)
  ),
  CONSTRAINT audit_exception_review_no_self_approval CHECK (reviewed_by IS NULL OR reviewed_by <> submitted_by)
);
CREATE INDEX IF NOT EXISTS idx_audit_exception_reviews_status_date
  ON public.audit_exception_reviews(status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_exception_reviews_source
  ON public.audit_exception_reviews(check_code, source_record_id);
CREATE INDEX IF NOT EXISTS idx_audit_exception_reviews_submitter
  ON public.audit_exception_reviews(submitted_by, submitted_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_audit_exception_reviews_pending_source
  ON public.audit_exception_reviews(check_code, source_record_id) WHERE status = 'PENDING';
