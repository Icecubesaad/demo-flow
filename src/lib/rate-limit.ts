const MAX_CONCURRENT = 2;
const MAX_DAILY = 10;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;

const activeJobs = new Set<string>();
const dailyMap = new Map<string, { count: number; windowStart: number }>();

export function tryAcquireSlot(
  key: string,
  jobId: string
): { ok: true } | { ok: false; reason: string } {
  // Check concurrent limit
  if (activeJobs.size >= MAX_CONCURRENT) {
    return { ok: false, reason: "Too many concurrent jobs (max 2)" };
  }

  // Check daily limit
  const now = Date.now();
  const entry = dailyMap.get(key);
  if (entry) {
    if (now - entry.windowStart > DAILY_WINDOW_MS) {
      dailyMap.set(key, { count: 1, windowStart: now });
    } else if (entry.count >= MAX_DAILY) {
      return { ok: false, reason: "Daily request limit reached (max 10 per 24h)" };
    } else {
      entry.count++;
    }
  } else {
    dailyMap.set(key, { count: 1, windowStart: now });
  }

  activeJobs.add(jobId);
  return { ok: true };
}

export function releaseSlot(jobId: string): void {
  activeJobs.delete(jobId);
}
