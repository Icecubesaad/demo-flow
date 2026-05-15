/**
 * Next.js instrumentation hook — runs once per server process at boot.
 * Used to start the in-process job worker so the DemoFlow pipeline runs
 * decoupled from the request lifecycle.
 *
 * https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
 */
export async function register() {
  // Only start the worker on the Node.js runtime (not Edge).
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Allow ops to disable the worker independently of the API (useful when
  // running a separate worker process or in CI).
  if (process.env.DEMOFLOW_DISABLE_WORKER === "1") {
    console.log("[Instrumentation] DEMOFLOW_DISABLE_WORKER=1 — skipping worker startup");
    return;
  }

  const { startJobWorker } = await import("@/lib/job-worker");
  startJobWorker();
}
