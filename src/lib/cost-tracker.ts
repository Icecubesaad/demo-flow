import fs from "fs";
import path from "path";

const VIDEOS_DIR = path.join(process.cwd(), "videos");

interface CostEntry {
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
  timestamp: number;
}

interface CostReport {
  entries: CostEntry[];
  totalCostUsd: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
}

// Rough per-model pricing (USD per 1M tokens)
const PRICING: Record<string, { input: number; output: number }> = {
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1": { input: 2.0, output: 8.0 },
  "gpt-4.1-mini-2025-04-14": { input: 0.4, output: 1.6 },
  "gpt-4.1-2025-04-14": { input: 2.0, output: 8.0 },
};

function getModelPricing(model: string): { input: number; output: number } {
  return PRICING[model] ?? { input: 0.4, output: 1.6 }; // default to mini pricing
}

/**
 * Track an OpenAI API call's usage for cost telemetry.
 * Persists to videos/<jobId>/cost.json.
 * The jobId "current" is a placeholder — the executor should call
 * setJobIdForCostTracking() before starting the pipeline.
 */
let activeJobId: string | null = null;

export function setJobIdForCostTracking(jobId: string): void {
  activeJobId = jobId;
}

export function trackOpenAICall(
  jobIdOrPlaceholder: string,
  model: string,
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number }
): void {
  const jobId = jobIdOrPlaceholder === "current" ? activeJobId : jobIdOrPlaceholder;
  if (!jobId) return;

  const pricing = getModelPricing(model);
  const costUsd =
    (usage.prompt_tokens / 1_000_000) * pricing.input +
    (usage.completion_tokens / 1_000_000) * pricing.output;

  const entry: CostEntry = {
    model,
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
    costUsd,
    timestamp: Date.now(),
  };

  const costPath = path.join(VIDEOS_DIR, jobId, "cost.json");
  let report: CostReport = { entries: [], totalCostUsd: 0, totalPromptTokens: 0, totalCompletionTokens: 0 };

  try {
    if (fs.existsSync(costPath)) {
      report = JSON.parse(fs.readFileSync(costPath, "utf-8"));
    }
  } catch {
    // start fresh
  }

  report.entries.push(entry);
  report.totalCostUsd = report.entries.reduce((sum, e) => sum + e.costUsd, 0);
  report.totalPromptTokens = report.entries.reduce((sum, e) => sum + e.promptTokens, 0);
  report.totalCompletionTokens = report.entries.reduce((sum, e) => sum + e.completionTokens, 0);

  try {
    fs.mkdirSync(path.dirname(costPath), { recursive: true });
    fs.writeFileSync(costPath, JSON.stringify(report, null, 2));
  } catch (err) {
    console.warn(`[CostTracker] Failed to write cost.json: ${err}`);
  }
}

export function getJobCost(jobId: string): CostReport | null {
  const costPath = path.join(VIDEOS_DIR, jobId, "cost.json");
  try {
    if (fs.existsSync(costPath)) {
      return JSON.parse(fs.readFileSync(costPath, "utf-8"));
    }
  } catch {}
  return null;
}
