import { Job } from "@/remotion/types";
import fs from "fs";
import path from "path";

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
  fs.writeFileSync(jobPath(job.id), JSON.stringify(job, null, 2));
}

// In-memory cache for fast reads; writes go to both
const cache = new Map<string, Job>();

export function createJob(url: string, description: string): Job {
  const id = crypto.randomUUID();
  const job: Job = {
    id,
    status: "generating_script",
    progress: 0,
    url,
    description,
    createdAt: Date.now(),
  };
  cache.set(id, job);
  writeJobFile(job);
  return job;
}

export function updateJob(
  id: string,
  updates: Partial<Pick<Job, "status" | "progress" | "videoUrl" | "error">>
): Job | undefined {
  const job = cache.get(id) ?? readJobFile(id);
  if (!job) return undefined;
  Object.assign(job, updates);
  cache.set(id, job);
  writeJobFile(job);
  return job;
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
