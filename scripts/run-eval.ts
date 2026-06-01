import { EVAL_SCENARIOS, EvalScenario } from "../src/lib/v2/eval-suite";
import { createDemoPlan } from "../src/lib/v2/demo-planner";
import { runV2Loop } from "../src/lib/v2/runtime-loop";
import { FailureReason } from "../src/lib/v2/types";
import path from "path";
import fs from "fs";

interface ScenarioResult {
  scenarioId: string;
  category: string;
  success: boolean;
  stepsTaken: number;
  costUsd: number;
  durationMs: number;
  failureReason?: FailureReason;
  failureMessage?: string;
}

async function runScenario(scenario: EvalScenario): Promise<ScenarioResult> {
  const jobId = `eval-${scenario.id}-${Date.now()}`;
  console.log(`\n======================================================`);
  console.log(`[EVAL HARNESS] Running Scenario: ${scenario.id}`);
  console.log(`URL: ${scenario.url}`);
  console.log(`Goal: ${scenario.prompt}`);
  console.log(`======================================================\n`);

  const startTime = Date.now();

  try {
    // 1. Generate Demo Plan
    console.log(`[EVAL HARNESS] Generating plan...`);
    const plan = await createDemoPlan(scenario.url, scenario.prompt);
    console.log(`[EVAL HARNESS] Plan generated: ${plan.narrative.length} steps.`);

    // 2. Run V2 Loop
    console.log(`[EVAL HARNESS] Launching V2 Execution Loop...`);
    const result = await runV2Loop(jobId, scenario.url, plan, {
      guardrails: {
        maxSteps: 15, // limit evaluation steps to prevent excessive costs
      },
    });

    console.log(`[EVAL HARNESS] Result: ${result.success ? "SUCCESS" : "FAILED"}`);
    if (!result.success) {
      console.log(`[EVAL HARNESS] Failure Reason: ${result.failureReason} — ${result.failureMessage}`);
    }

    return {
      scenarioId: scenario.id,
      category: scenario.category,
      success: result.success,
      stepsTaken: result.diagnostic.steps.length,
      costUsd: result.diagnostic.totalCostUsd,
      durationMs: Date.now() - startTime,
      failureReason: result.failureReason,
      failureMessage: result.failureMessage,
    };
  } catch (err) {
    console.error(`[EVAL HARNESS] Unhandled scenario exception:`, err);
    return {
      scenarioId: scenario.id,
      category: scenario.category,
      success: false,
      stepsTaken: 0,
      costUsd: 0,
      durationMs: Date.now() - startTime,
      failureReason: FailureReason.UNKNOWN,
      failureMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main() {
  console.log("Starting DemoFlow V2 Evaluation Harness...");
  const results: ScenarioResult[] = [];

  // Run all scenarios sequentially
  for (const scenario of EVAL_SCENARIOS) {
    const res = await runScenario(scenario);
    results.push(res);
  }

  // ─── Print Final Summary ───
  console.log("\n========================================================================");
  console.log("                        EVALUATION HARNESS REPORT                       ");
  console.log("========================================================================");

  let successCount = 0;
  let totalCost = 0;
  let totalSteps = 0;
  let totalDuration = 0;

  console.log(
    String("Scenario ID").padEnd(25) +
      " | " +
      String("Category").padEnd(12) +
      " | " +
      String("Result").padEnd(8) +
      " | " +
      String("Steps").padEnd(5) +
      " | " +
      String("Cost ($)").padEnd(8) +
      " | " +
      String("Duration(s)").padEnd(11) +
      " | Failure Reason"
  );
  console.log("-".repeat(110));

  for (const r of results) {
    if (r.success) successCount++;
    totalCost += r.costUsd;
    totalSteps += r.stepsTaken;
    totalDuration += r.durationMs;

    const resStr = r.success ? "SUCCESS" : "FAIL";
    const costStr = r.costUsd.toFixed(4);
    const durStr = (r.durationMs / 1000).toFixed(1);
    const failReasonStr = r.failureReason || "";

    console.log(
      r.scenarioId.padEnd(25) +
        " | " +
        r.category.padEnd(12) +
        " | " +
        resStr.padEnd(8) +
        " | " +
        String(r.stepsTaken).padEnd(5) +
        " | " +
        costStr.padEnd(8) +
        " | " +
        durStr.padEnd(11) +
        " | " +
        failReasonStr
    );
  }

  console.log("-".repeat(110));
  const successRate = (successCount / results.length) * 100;
  console.log(`Success Rate:           ${successRate.toFixed(1)}% (${successCount}/${results.length})`);
  console.log(`Total Estimated Cost:   $${totalCost.toFixed(4)}`);
  console.log(`Avg Steps per Run:      ${(totalSteps / results.length).toFixed(1)}`);
  console.log(`Avg Duration per Run:   ${(totalDuration / results.length / 1000).toFixed(1)}s`);
  console.log("========================================================================");
}

main().catch((err) => {
  console.error("Evaluation run crashed:", err);
  process.exit(1);
});
