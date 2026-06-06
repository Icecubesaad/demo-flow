-- Migration: add `pending` status, idempotency_key, and worker claim metadata.
-- Run this in the Supabase SQL Editor against your existing database.

-- 1. Allow `pending` status in CHECK constraint
ALTER TABLE jobs DROP CONSTRAINT IF EXISTS jobs_status_check;
ALTER TABLE jobs ADD CONSTRAINT jobs_status_check
  CHECK (status IN (
    'pending',
    'generating_script',
    'executing_flow',
    'rendering_video',
    'applying_motion_blur',
    'complete',
    'error'
  ));

-- 2. Idempotency support — unique per (user, key) when key is set.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS jobs_user_idempotency_key
  ON jobs(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- 3. Worker bookkeeping — used by the in-process worker to detect stale
--    jobs after a crash/redeploy and to attribute jobs to the worker that
--    is currently running them.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS worker_id TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;

-- 4. Job payload — the worker reads url/description from the row, but
--    auth + captureTier need to be persisted because the API route creates
--    the job and the worker (potentially in a separate process) executes.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS auth_payload JSONB;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS capture_tier TEXT;

-- 5. Index for pending-job poll (fast queue lookup).
CREATE INDEX IF NOT EXISTS jobs_pending_idx
  ON jobs(created_at)
  WHERE status = 'pending';

-- 6. Index for stale-job sweep on boot.
CREATE INDEX IF NOT EXISTS jobs_in_flight_idx
  ON jobs(claimed_at)
  WHERE status IN ('generating_script','executing_flow','rendering_video','applying_motion_blur');
