import { Job } from "@/remotion/types";
import { createAdminClient } from "@/lib/supabase-admin";
import fs from "fs";
import path from "path";

import { getProjectRoot } from "@/lib/project-root";

const TESTING = process.env.TESTING_MODE === "true";
const JOBS_DIR = path.join(getProjectRoot(), "videos");

function jobPath(id: string): string {
  return path.join(JOBS_DIR, id, "job.json");
}

function readJobFile(id: string): Job | undefined {
  const p = jobPath(id);
  if (!fs.existsSync(p)) return undefined;
  return JSON.parse(fs.readFileSync(p, "utf-8")) as Job;
}

function writeJobFile(job: Job): void {
  const dir = path.dirname(jobPath(job.id));
  fs.mkdirSync(dir, { recursive: true });
  const clone = { ...job } as Record<string, unknown>;
  delete clone.auth;
  fs.writeFileSync(jobPath(job.id), JSON.stringify(clone, null, 2));
}

// In-memory cache for fast reads; writes go to both local files and Supabase
const cache = new Map<string, Job>();

export function createJob(url: string, description: string, id?: string, status: Job["status"] = "pending", userId?: string): Job {
  const jobId = id ?? crypto.randomUUID();
  const job: Job = {
    id: jobId,
    status,
    progress: 0,
    url,
    description,
    createdAt: Date.now(),
    userId,
  };
  cache.set(jobId, job);
  writeJobFile(job);
  return job;
}

export interface CreateJobInSupabaseOptions {
  status?: string;
  idempotencyKey?: string | null;
  authPayload?: object | null;
  captureTier?: string | null;
  reservedCreditId?: string | null;
}

/**
 * Insert a job row in Supabase. Returns the inserted row's id, or — when
 * an `idempotencyKey` collides with an existing (user_id, idempotency_key)
 * pair — the existing row's id, signalling no-op for the caller.
 */
export async function createJobInSupabase(
  jobId: string,
  userId: string,
  url: string,
  description: string,
  options: CreateJobInSupabaseOptions = {}
): Promise<{ id: string; existed: boolean }> {
  if (TESTING) return { id: jobId, existed: false };
  const admin = createAdminClient();

  // Idempotency pre-check
  if (options.idempotencyKey) {
    const { data: existing } = await admin
      .from("jobs")
      .select("id")
      .eq("user_id", userId)
      .eq("idempotency_key", options.idempotencyKey)
      .maybeSingle();
    if (existing) {
      return { id: existing.id, existed: true };
    }
  }

  const { error } = await admin.from("jobs").insert({
    id: jobId,
    user_id: userId,
    status: options.status ?? "pending",
    progress: 0,
    url,
    description,
    idempotency_key: options.idempotencyKey ?? null,
    auth_payload: options.authPayload ?? null,
    capture_tier: options.captureTier ?? null,
    reserved_credit_id: options.reservedCreditId ?? null,
  });

  if (error) {
    // Race: another concurrent request inserted the same idempotency key
    // between our check and our insert. Fall back to looking it up.
    if (options.idempotencyKey && /duplicate key|unique constraint/i.test(error.message)) {
      const { data: racedRow } = await admin
        .from("jobs")
        .select("id")
        .eq("user_id", userId)
        .eq("idempotency_key", options.idempotencyKey)
        .maybeSingle();
      if (racedRow) return { id: racedRow.id, existed: true };
    }
    console.error("[createJobInSupabase]", error);
    throw new Error(`Failed to create job: ${error.message}`);
  }
  return { id: jobId, existed: false };
}

export function updateJob(
  id: string,
  updates: Partial<Pick<Job, "status" | "progress" | "videoUrl" | "error" | "errorCode" | "failureCategory" | "failureDetails" | "diagnosticTraceUrl" | "siteClassification">>
): Job | undefined {
  const job = cache.get(id) ?? readJobFile(id);
  if (!job) return undefined;
  Object.assign(job, updates);
  cache.set(id, job);
  writeJobFile(job);
  return job;
}

export async function updateJobInSupabase(
  jobId: string,
  userId: string,
  updates: {
    status?: string;
    progress?: number;
    video_url?: string | null;
    video_storage_path?: string | null;
    error_message?: string | null;
    error_code?: string | null;
    duration_ms?: number | null;
    completed_at?: string | null;
    failure_category?: string | null;
    failure_details?: string | null;
    diagnostic_trace_url?: string | null;
    plan_snapshot?: object | null;
    site_classification?: object | string | null;
    worker_heartbeat_at?: string | null;
  }
) {
  if (TESTING) return;
  const admin = createAdminClient();
  const { error } = await admin
    .from("jobs")
    .update(updates)
    .eq("id", jobId)
    .eq("user_id", userId);
  if (error) console.error("[updateJobInSupabase]", error);
}

export function getJob(id: string): Job | undefined {
  const job = readJobFile(id);
  if (job) cache.set(id, job);
  return job || cache.get(id);
}

export function listJobs(): Job[] {
  if (!fs.existsSync(JOBS_DIR)) return [];
  const dirs = fs.readdirSync(JOBS_DIR).filter((d) =>
    fs.existsSync(path.join(JOBS_DIR, d, "job.json"))
  );
  const jobs: Job[] = [];
  for (const id of dirs) {
    const job = cache.get(id) ?? readJobFile(id);
    if (job) {
      cache.set(id, job);
      jobs.push(job);
    }
  }
  return jobs.sort((a, b) => b.createdAt - a.createdAt);
}

export async function listJobsForUser(userId: string): Promise<Job[]> {
  if (TESTING) {
    // In testing mode, use local files only
    return listJobs();
  }
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("jobs")
        .select("id, status, progress, url, description, video_url, error_message, error_code, failure_category, failure_details, diagnostic_trace_url, site_classification, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (data) {
      return data.map((row) => ({
        id: row.id,
        status: row.status as Job["status"],
        progress: row.progress,
        url: row.url,
        description: row.description,
        videoUrl: row.video_url ?? undefined,
        error: row.error_message ?? undefined,
        errorCode: row.error_code ?? undefined,
        failureCategory: row.failure_category ?? undefined,
        failureDetails: row.failure_details ?? undefined,
        diagnosticTraceUrl: row.diagnostic_trace_url ?? undefined,
        siteClassification: typeof row.site_classification === "string" ? row.site_classification : row.site_classification?.kind,
        createdAt: new Date(row.created_at).getTime(),
      }));
    }
  } catch (err) {
    console.warn("[listJobsForUser] Supabase failed, falling back to local files:", err instanceof Error ? err.message : err);
  }
  // Fallback to local files filtered by userId
  return listJobs().filter((j) => j.userId === userId);
}
