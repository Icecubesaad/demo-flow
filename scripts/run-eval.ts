import { EVAL_SCENARIOS, REALWORLD_SCENARIOS, SMOKE_SCENARIOS, EvalScenario } from "../src/lib/v2/eval-suite";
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
  const args = new Map<string, string | boolean>();
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = process.argv[i + 1];
      if (next && !next.startsWith("--")) {
        args.set(key, next);
        i++;
      } else {
        args.set(key, true);
      }
    }
  }

  const suite = String(args.get("suite") || "smoke");
  const scenarioId = args.get("id") ? String(args.get("id")) : null;
  const json = args.has("json");
  const failOnFailures = args.has("fail-on-failures");
  const jsonPath = args.get("json-path") ? String(args.get("json-path")) : null;

  let scenarios: EvalScenario[];
  if (suite === "curated" || suite === "realworld") {
    scenarios = REALWORLD_SCENARIOS;
  } else if (suite === "default") {
    scenarios = EVAL_SCENARIOS;
  } else {
    scenarios = SMOKE_SCENARIOS;
  }

  if (scenarioId) {
    scenarios = scenarios.filter((scenario) => scenario.id === scenarioId);
    if (scenarios.length === 0) {
      throw new Error(`No eval scenario found for id "${scenarioId}"`);
    }
  }

  // Run all scenarios sequentially
  for (const scenario of scenarios) {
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

  if (json || jsonPath) {
    const payload = {
      suite,
      scenarioId,
      successRate,
      successCount,
      total: results.length,
      totalCost,
      totalSteps,
      totalDuration,
      results,
    };
    const output = JSON.stringify(payload, null, 2);
    if (jsonPath) {
      fs.mkdirSync(path.dirname(path.resolve(jsonPath)), { recursive: true });
      fs.writeFileSync(jsonPath, output);
    } else {
      console.log(output);
    }
  }

  if (failOnFailures && successCount < results.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Evaluation run crashed:", err);
  process.exit(1);
});
