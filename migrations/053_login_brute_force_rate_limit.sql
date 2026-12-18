-- STEP3043-3052: database-backed login throttling. Safe to re-run.
-- Only HMAC key hashes are stored; raw usernames and client addresses are not.
CREATE TABLE IF NOT EXISTS public.login_attempt_limits (
  key_hash CHAR(64) PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  blocked_until TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS login_attempt_limits_updated_at_idx
  ON public.login_attempt_limits (updated_at);
