-- Run this in the Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  api_key TEXT UNIQUE DEFAULT uuid_generate_v4()::text,
  subscription_tier TEXT NOT NULL DEFAULT 'hobby' CHECK (subscription_tier IN ('free', 'starter', 'hobby', 'pro', 'studio')),
  subscription_expires_at TIMESTAMPTZ,
  whop_user_id TEXT,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  subscription_status TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  videos_used_this_period INT NOT NULL DEFAULT 0,
  videos_used_lifetime INT NOT NULL DEFAULT 0,
  period_started_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Jobs table (user-scoped)
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'generating_script', 'executing_flow', 'rendering_video', 'applying_motion_blur', 'complete', 'error', 'canceled')),
  progress INT NOT NULL DEFAULT 0,
  url TEXT NOT NULL,
  description TEXT NOT NULL,
  video_url TEXT,
  video_r2_key TEXT,
  error_message TEXT,
  error_code TEXT,
  duration_ms INT,
  -- Idempotency: a client may send the same Idempotency-Key header to safely
  -- retry; the API returns the existing jobId instead of creating a duplicate.
  idempotency_key TEXT,
  -- Worker bookkeeping for the in-process pending-job poller.
  worker_id TEXT,
  claimed_at TIMESTAMPTZ,
  -- Job payload persisted so the worker (decoupled from the request) can
  -- run the pipeline after the API route returns.
  auth_payload JSONB,
  capture_tier TEXT,
  reserved_credit_id UUID,
  failure_category TEXT,
  failure_details TEXT,
  worker_heartbeat_at TIMESTAMPTZ,
  diagnostic_trace_url TEXT,
  plan_snapshot JSONB,
  site_classification JSONB,
  canceled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usage_credit_reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('hobby', 'pro', 'studio')),
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'consumed', 'released')),
  created_at TIMESTAMPTZ DEFAULT now(),
  consumed_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ
);

-- Idempotency: at most one job per (user, key) when key is set.
CREATE UNIQUE INDEX IF NOT EXISTS jobs_user_idempotency_key
  ON jobs(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- Fast pending-job lookup for the worker.
CREATE INDEX IF NOT EXISTS jobs_pending_idx
  ON jobs(created_at)
  WHERE status = 'pending';

-- Stale-job sweep on worker boot.
CREATE INDEX IF NOT EXISTS jobs_in_flight_idx
  ON jobs(claimed_at)
  WHERE status IN ('generating_script','executing_flow','rendering_video','applying_motion_blur');

-- Row Level Security policies
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read/update their own profile
CREATE POLICY "Users can read own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Jobs: users can only CRUD their own jobs
CREATE POLICY "Users can read own jobs" ON jobs
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own jobs" ON jobs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own jobs" ON jobs
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own jobs" ON jobs
  FOR DELETE USING (auth.uid() = user_id);

-- Function to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER jobs_updated_at BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger to auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Waitlist table (for pre-launch signups)
CREATE TABLE IF NOT EXISTS waitlist (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Invites table (for controlled launch access)
CREATE TABLE IF NOT EXISTS invites (
  token TEXT PRIMARY KEY,
  email TEXT,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);
