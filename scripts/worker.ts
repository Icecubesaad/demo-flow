import { startJobWorker, stopJobWorker } from "../src/lib/job-worker";

console.log("[Worker Entrypoint] Starting DemoFlow worker process.");
startJobWorker();

const shutdown = () => {
  console.log("[Worker Entrypoint] Shutting down.");
  stopJobWorker();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
