import { Job, JobStatus } from "@/remotion/types";

const jobs = new Map<string, Job>();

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
  jobs.set(id, job);
  return job;
}

export function updateJob(
  id: string,
  updates: Partial<Pick<Job, "status" | "progress" | "videoUrl" | "error">>
): Job | undefined {
  const job = jobs.get(id);
  if (!job) return undefined;
  Object.assign(job, updates);
  return job;
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

export function listJobs(): Job[] {
  return Array.from(jobs.values()).sort(
    (a, b) => b.createdAt - a.createdAt
  );
}
