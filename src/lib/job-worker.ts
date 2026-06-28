import { createAdminClient } from "@/lib/supabase-admin";
import { runJob } from "@/lib/run-job";
import { AuthOptions } from "@/lib/executor";
import { refundUsage } from "@/lib/usage";
import { Job } from "@/remotion/types";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getProjectRoot } from "@/lib/project-root";

/**
 * In-process Supabase-polling worker for the DemoFlow pipeline.
 *
 * Design rationale:
 * - Fixes the "pipeline runs in the request handler" bug: the API route
 *   inserts a row with status='pending' and returns immediately. The
 *   worker (started by Next.js instrumentation) picks it up.
 * - Multi-instance correctness: claim prefers a Postgres RPC that uses
 *   `FOR UPDATE SKIP LOCKED`, with the legacy guarded update as fallback
 *   while older deployments roll the migration forward.
 * - Crash recovery: on boot, we sweep `executing_*` jobs whose `claimed_at`
 *   is older than STALE_AFTER_MS and mark them errored.
 *
 */

const POLL_INTERVAL_MS = 2_000;
const STALE_AFTER_MS = 20 * 60 * 1000; // jobs in-flight >20m get reset
const MAX_CONCURRENT_JOBS = Number(process.env.DEMOFLOW_WORKER_CONCURRENCY ?? "2");
const TESTING = process.env.TESTING_MODE === "true";

// One worker id per Node process; useful for log correlation if you ever
// run multiple replicas pointing at the same Supabase.
const WORKER_ID = `${process.pid}-${crypto.randomBytes(4).toString("hex")}`;

let started = false;
let runningCount = 0;
let pollTimer: NodeJS.Timeout | null = null;

interface JobRow {
  id: string;
  user_id: string;
  url: string;
  description: string;
  auth_payload: AuthOptions | null;
  capture_tier: string | null;
  reserved_credit_id?: string | null;
}

async function fetchUserEmail(admin: ReturnType<typeof createAdminClient>, userId: string): Promise<string | null> {
  try {
    const { data } = await admin.from("profiles").select("email").eq("id", userId).single();
    return data?.email ?? null;
  } catch {
    return null;
  }
}

/**
 * Scan local videos/ directories for pending jobs and claim the oldest one
 * by updating its job.json status to generating_script.
 */
function claimNextLocalJob(): JobRow | null {
  try {
    const jobsDir = path.join(getProjectRoot(), "videos");
    if (!fs.existsSync(jobsDir)) return null;

    const entries = fs.readdirSync(jobsDir, { withFileTypes: true });
    const pendingJobs: Array<{ job: Job; path: string }> = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const jobFile = path.join(jobsDir, entry.name, "job.json");
      if (!fs.existsSync(jobFile)) continue;
      try {
        const raw = fs.readFileSync(jobFile, "utf-8");
        const job = JSON.parse(raw) as Job;
        if (job.status === "pending") {
          pendingJobs.push({ job, path: jobFile });
        }
      } catch {
        // ignore malformed files
      }
    }

    if (pendingJobs.length === 0) return null;

    // Sort by createdAt ascending (oldest first)
    pendingJobs.sort((a, b) => (a.job.createdAt ?? 0) - (b.job.createdAt ?? 0));
    const oldest = pendingJobs[0];

    // Claim by updating the file
    oldest.job.status = "generating_script";
    oldest.job.progress = 1;
    fs.writeFileSync(oldest.path, JSON.stringify(oldest.job, null, 2));

    return {
      id: oldest.job.id,
      user_id: oldest.job.userId ?? "00000000-0000-0000-0000-000000000001",
      url: oldest.job.url,
      description: oldest.job.description,
      auth_payload: null,
      capture_tier: null,
      reserved_credit_id: null,
    };
  } catch (err) {
    console.warn(`[Worker ${WORKER_ID}] Local job claim failed: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

/**
 * Atomically claim one pending job for this worker.
 * Returns the claimed row, or null if no pending jobs exist.
 *
 * Note: we read the oldest pending id first, then UPDATE WHERE status='pending'.
 * If two workers race on the same id, only one UPDATE will affect a row
 * (the other sees status already changed) and the loser returns null.
 */
async function claimNextJob(): Promise<JobRow | null> {
  const admin = createAdminClient();

  const { data: rpcClaimed, error: rpcErr } = await admin
    .rpc("claim_pending_job", { worker_id_arg: WORKER_ID })
    .maybeSingle();

  if (rpcClaimed && !rpcErr) {
    return rpcClaimed as JobRow;
  }

  if (rpcErr && !/function .* does not exist|schema cache/i.test(rpcErr.message)) {
    console.warn(`[Worker ${WORKER_ID}] RPC claim failed, falling back: ${rpcErr.message}`);
  }

  const { data: pending, error: selErr } = await admin
    .from("jobs")
    .select("id")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (selErr) {
    console.warn(`[Worker ${WORKER_ID}] Supabase select error: ${selErr.message}`);
    return claimNextLocalJob();
  }

  if (!pending) {
    return claimNextLocalJob();
  }

  const { data: claimed, error: updErr } = await admin
    .from("jobs")
    .update({
      status: "generating_script",
      worker_id: WORKER_ID,
      claimed_at: new Date().toISOString(),
      worker_heartbeat_at: new Date().toISOString(),
      progress: 1,
    })
    .eq("id", pending.id)
    .eq("status", "pending") // atomic guard: only one worker wins
    .select("id, user_id, url, description, auth_payload, capture_tier, reserved_credit_id")
    .maybeSingle();

  if (updErr || !claimed) {
    return claimNextLocalJob();
  }
  return claimed as JobRow;
}

/**
 * Mark in-flight jobs that haven't been touched in STALE_AFTER_MS as errored.
 * Called once on boot; covers the "process crashed mid-pipeline" case.
 */
async function sweepStaleJobs(attempt = 0): Promise<void> {
  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - STALE_AFTER_MS).toISOString();

  const { data, error } = await admin
    .from("jobs")
    .update({
      status: "error",
      error_message: "Job interrupted by server restart and exceeded recovery window.",
      error_code: "STALE_RESET",
      failure_category: "temporary_infra",
      failure_details: "The worker stopped updating its heartbeat before the job completed.",
    })
    .in("status", ["generating_script", "executing_flow", "rendering_video", "applying_motion_blur"])
    .or(`worker_heartbeat_at.lt.${cutoff},and(worker_heartbeat_at.is.null,claimed_at.lt.${cutoff})`)
    .select("id, user_id");

  if (error) {
    if (/schema cache|Could not find the table/i.test(error.message) && attempt < 3) {
      console.warn(`[Worker ${WORKER_ID}] Schema cache stale on sweep, retrying (${attempt + 1}/3)...`);
      await new Promise((r) => setTimeout(r, 1000));
      return sweepStaleJobs(attempt + 1);
    }
    console.warn(`[Worker ${WORKER_ID}] Stale sweep failed: ${error.message}`);
    return;
  }
  if (data && data.length) {
    console.log(`[Worker ${WORKER_ID}] Reset ${data.length} stale job(s) older than ${STALE_AFTER_MS}ms`);
    // Refund usage for each crashed job so the user isn't charged for work
    // we never delivered. Best-effort; failures here are logged but ignored.
    for (const row of data as Array<{ id: string; user_id: string }>) {
      try {
        await refundUsage(row.user_id);
      } catch (e) {
        console.warn(`[Worker ${WORKER_ID}] Refund failed for stale job ${row.id}: ${e instanceof Error ? e.message : e}`);
      }
    }
  }
}

/**
 * Mark old local pending jobs as errored so they don't get re-claimed
 * every time the server restarts. Called once on boot.
 */
function sweepStaleLocalJobs(): void {
  try {
    const jobsDir = path.join(getProjectRoot(), "videos");
    if (!fs.existsSync(jobsDir)) return;

    const entries = fs.readdirSync(jobsDir, { withFileTypes: true });
    const cutoff = Date.now() - STALE_AFTER_MS;
    let swept = 0;

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const jobFile = path.join(jobsDir, entry.name, "job.json");
      if (!fs.existsSync(jobFile)) continue;
      try {
        const raw = fs.readFileSync(jobFile, "utf-8");
        const job = JSON.parse(raw) as Job;
        if (job.status === "pending" && (job.createdAt ?? 0) < cutoff) {
          job.status = "error";
          job.error = "Job interrupted by server restart and exceeded recovery window.";
          job.errorCode = "STALE_RESET";
          fs.writeFileSync(jobFile, JSON.stringify(job, null, 2));
          swept++;
        }
      } catch {
        // ignore malformed files
      }
    }

    if (swept > 0) {
      console.log(`[Worker ${WORKER_ID}] Swept ${swept} stale local job(s) older than ${STALE_AFTER_MS}ms`);
    }
  } catch (err) {
    console.warn(`[Worker ${WORKER_ID}] Local stale sweep failed: ${err instanceof Error ? err.message : err}`);
  }
}

async function pollOnce(): Promise<void> {
  if (runningCount >= MAX_CONCURRENT_JOBS) return;

  const job = await claimNextJob();
  if (!job) return;

  runningCount++;
  console.log(`[Worker ${WORKER_ID}] Claimed job ${job.id} (running=${runningCount}/${MAX_CONCURRENT_JOBS})`);

  // Run async without awaiting so the poll loop can claim more concurrent jobs.
  void (async () => {
    try {
      const admin = createAdminClient();
      const userEmail = await fetchUserEmail(admin, job.user_id);
      await runJob({
        jobId: job.id,
        url: job.url,
        description: job.description,
        userId: job.user_id,
        userEmail,
        ip: undefined,
        auth: job.auth_payload ?? undefined,
        captureTier: job.capture_tier ?? undefined,
        reservedCreditId: job.reserved_credit_id ?? undefined,
      });
    } catch (err) {
      // runJob handles its own errors, but defend against bugs in it.
      console.error(`[Worker ${WORKER_ID}] Unhandled error in runJob for ${job.id}:`, err);
    } finally {
      runningCount--;
    }
  })();
}

export function startJobWorker(): void {
  if (started) return;
  started = true;

  console.log(`[Worker ${WORKER_ID}] Starting (concurrency=${MAX_CONCURRENT_JOBS}, poll=${POLL_INTERVAL_MS}ms)`);

  // Boot-time sweep of stale jobs; intentionally not awaited.
  sweepStaleJobs().catch((err) =>
    console.warn(`[Worker ${WORKER_ID}] sweep error: ${err instanceof Error ? err.message : err}`)
  );
  sweepStaleLocalJobs();

  const tick = async () => {
    try {
      await pollOnce();
    } catch (err) {
      console.warn(`[Worker ${WORKER_ID}] poll error: ${err instanceof Error ? err.message : err}`);
    } finally {
      pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
    }
  };

  pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
}

export function stopJobWorker(): void {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  started = false;
}
