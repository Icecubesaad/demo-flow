import { Job } from "@/remotion/types";
import { createAdminClient } from "@/lib/supabase-admin";
import fs from "fs";
import path from "path";

const TESTING = process.env.TESTING_MODE === "true";
const JOBS_DIR = path.join(process.cwd(), "videos");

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

export function createJob(url: string, description: string, id?: string): Job {
  const jobId = id ?? crypto.randomUUID();
  const job: Job = {
    id: jobId,
    status: "generating_script",
    progress: 0,
    url,
    description,
    createdAt: Date.now(),
  };
  cache.set(jobId, job);
  writeJobFile(job);
  return job;
}

export async function createJobInSupabase(
  jobId: string,
  userId: string,
  url: string,
  description: string
) {
  if (TESTING) return;
  const admin = createAdminClient();
  const { error } = await admin.from("jobs").insert({
    id: jobId,
    user_id: userId,
    status: "generating_script",
    progress: 0,
    url,
    description,
  });
  if (error) console.error("[createJobInSupabase]", error);
}

export function updateJob(
  id: string,
  updates: Partial<Pick<Job, "status" | "progress" | "videoUrl" | "error" | "errorCode">>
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
  if (cache.has(id)) return cache.get(id);
  const job = readJobFile(id);
  if (job) cache.set(id, job);
  return job;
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
  const admin = createAdminClient();
  const { data } = await admin
    .from("jobs")
    .select("id, status, progress, url, description, video_url, error_message, error_code, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!data) return [];
  return data.map((row) => ({
    id: row.id,
    status: row.status as Job["status"],
    progress: row.progress,
    url: row.url,
    description: row.description,
    videoUrl: row.video_url ?? undefined,
    error: row.error_message ?? undefined,
    errorCode: row.error_code ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
  }));
}
