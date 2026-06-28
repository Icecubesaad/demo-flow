-- SaaS launch hardening: billing tiers, credit reservations, diagnostics, queue RPC.

-- Ensure UUID generator exists on projects that don't have uuid-ossp enabled.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE profiles
  DROP CONSTRAINT IF EXISTS profiles_subscription_tier_check;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_subscription_tier_check
  CHECK (subscription_tier IN ('free', 'starter', 'hobby', 'pro', 'studio'));

UPDATE profiles SET subscription_tier = 'hobby' WHERE subscription_tier = 'free';
UPDATE profiles SET subscription_tier = 'pro' WHERE subscription_tier = 'starter';

ALTER TABLE profiles
  ALTER COLUMN subscription_tier SET DEFAULT 'hobby',
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status TEXT,
  ADD COLUMN IF NOT EXISTS current_period_start TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS usage_credit_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('hobby', 'pro', 'studio')),
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'consumed', 'released')),
  created_at TIMESTAMPTZ DEFAULT now(),
  consumed_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS usage_credit_reservations_user_status_idx
  ON usage_credit_reservations(user_id, status, created_at);

ALTER TABLE jobs
  DROP CONSTRAINT IF EXISTS jobs_status_check;

ALTER TABLE jobs
  ADD CONSTRAINT jobs_status_check
  CHECK (status IN ('pending', 'generating_script', 'executing_flow', 'rendering_video', 'applying_motion_blur', 'complete', 'error', 'canceled'));

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS reserved_credit_id UUID REFERENCES usage_credit_reservations(id),
  ADD COLUMN IF NOT EXISTS failure_category TEXT,
  ADD COLUMN IF NOT EXISTS failure_details TEXT,
  ADD COLUMN IF NOT EXISTS worker_heartbeat_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS diagnostic_trace_url TEXT,
  ADD COLUMN IF NOT EXISTS plan_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS site_classification JSONB,
  ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS jobs_worker_heartbeat_idx
  ON jobs(worker_heartbeat_at)
  WHERE status IN ('generating_script','executing_flow','rendering_video','applying_motion_blur');

CREATE OR REPLACE FUNCTION claim_pending_job(worker_id_arg TEXT)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  url TEXT,
  description TEXT,
  auth_payload JSONB,
  capture_tier TEXT,
  reserved_credit_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH next_job AS (
    SELECT jobs.id
    FROM jobs
    WHERE jobs.status = 'pending'
    ORDER BY jobs.created_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT 1
  )
  UPDATE jobs
  SET
    status = 'generating_script',
    worker_id = worker_id_arg,
    claimed_at = now(),
    worker_heartbeat_at = now(),
    progress = 1
  FROM next_job
  WHERE jobs.id = next_job.id
  RETURNING
    jobs.id,
    jobs.user_id,
    jobs.url,
    jobs.description,
    jobs.auth_payload,
    jobs.capture_tier,
    jobs.reserved_credit_id;
END;
$$;
