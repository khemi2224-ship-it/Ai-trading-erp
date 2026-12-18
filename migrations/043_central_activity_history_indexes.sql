-- STEP127: indexes supporting the central activity-history feed.
-- Existing audit_logs remain the source of legacy business activity; review events
-- are read from their dedicated append-only history table.
CREATE INDEX IF NOT EXISTS idx_audit_logs_activity_time
  ON public.audit_logs(action_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_activity_actor_time
  ON public.audit_logs(user_id, action_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_activity_entity_time
  ON public.audit_logs(entity_type, action_at DESC);
