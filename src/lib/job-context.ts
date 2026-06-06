import { AsyncLocalStorage } from "async_hooks";

/**
 * Per-job AsyncLocalStorage context. Used to attribute LLM costs and logs
 * to the correct jobId when multiple pipelines run concurrently.
 *
 * Wrap pipeline entry points with `runWithJobContext(jobId, () => ...)`.
 * Anywhere downstream, call `getCurrentJobId()` to retrieve it.
 */
interface JobContext {
  jobId: string;
}

const storage = new AsyncLocalStorage<JobContext>();

export function runWithJobContext<T>(
  jobId: string,
  fn: () => Promise<T>
): Promise<T> {
  return storage.run({ jobId }, fn);
}

export function getCurrentJobId(): string | null {
  return storage.getStore()?.jobId ?? null;
}
