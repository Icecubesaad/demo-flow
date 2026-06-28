import { chromium, Page, BrowserContext } from "playwright";
import path from "path";
import fs from "fs";
import {
  DemoPlan,
  DemoStep,
  DemoEvent,
  RuntimeDecision,
  FailureReason,
  ActionRecord,
  RunDiagnostic,
  RunDiagnosticStep,
  RuntimeObservation,
  VerificationResult,
  SiteClassification,
} from "./types";
import { observeRuntimePage } from "./runtime-observation";
import { decideNextAction } from "./decision-engine";
import {
  resolveTargetFromObservation,
  locatorForInteractiveNode,
} from "./locators";
import {
  GuardrailConfig,
  DEFAULT_GUARDRAILS,
  createGuardrailState,
  checkGuardrails,
} from "./guardrails";
import {
  createClassifiedFailure,
  appendStepDiagnostic,
  saveDiagnosticTrace,
} from "./diagnostics";
import { resolveObstructions, detectObstruction } from "./obstruction-resolver";
import { waitForPageReadiness } from "./page-readiness";
import { checkActionability } from "./actionability";
import {
  captureTargetVerificationSnapshot,
  TargetVerificationSnapshot,
  verifyActionOutcome,
} from "./outcome-verifier";
import { verifyDemoCompletion } from "./completion-verifier";
import { scrollPage } from "./scroll-manager";
import { buildEventLog } from "./recording-metadata";
import { applySessionState, SavedSession } from "./auth-manager";
import { getProjectRoot } from "@/lib/project-root";
import { resolveViewport } from "@/lib/executor";
import { AuthOptions } from "@/lib/executor";
import { SiteContext } from "@/lib/site-analyzer";
import { classifyRuntimeSite } from "./site-classifier";

const VIDEOS_DIR = path.join(getProjectRoot(), "videos");

// â”€â”€â”€ V2 Execution Result â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface V2ExecutionResult {
  videoPath: string;
  eventsPath: string;
  tracePath: string;
  duration: number;
  events: DemoEvent[];
  diagnostic: RunDiagnostic;
  success: boolean;
  failureReason?: FailureReason;
  failureMessage?: string;
}

export interface V2ExecuteOptions {
  guardrails?: Partial<GuardrailConfig>;
  auth?: AuthOptions;
  captureTier?: string;
  siteContext?: SiteContext;
  onProgress?: (step: number, message: string) => void;
}

// â”€â”€â”€ Action Dispatcher â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function dispatchAction(
  page: Page,
  decision: RuntimeDecision,
  observation: RuntimeObservation,
): Promise<{
  success: boolean;
  error?: string;
  scrollMetadata?: { isDeadEnd: boolean; scrolled: boolean };
}> {
  try {
    let targetLocator = undefined;
    if (decision.target?.id) {
      const node = resolveTargetFromObservation(
        observation,
        decision.target.id,
      );
      if (node) {
        targetLocator = locatorForInteractiveNode(page, node);
      }
    }

    switch (decision.action) {
      case "click": {
        if (!targetLocator)
          return { success: false, error: "No target for click" };
        await targetLocator.first().click({ timeout: 5000 });
        return { success: true };
      }

      case "type": {
        if (!decision.text)
          return { success: false, error: "No text for type action" };
        if (targetLocator) {
          const loc = targetLocator.first();
          await loc.focus({ timeout: 5000 }).catch(() => {});
          await loc.clear({ timeout: 5000 }).catch(() => {});
          await loc.pressSequentially(decision.text, { delay: 30 });
        } else {
          await page.keyboard.type(decision.text, { delay: 30 });
        }
        return { success: true };
      }

      case "paste": {
        if (!decision.text)
          return { success: false, error: "No text for paste action" };
        if (targetLocator) {
          // Prefer fill for input/textarea â€” most reliable
          try {
            await targetLocator.first().fill(decision.text, { timeout: 5000 });
            return { success: true };
          } catch {
            // Fall through to insertText
          }
          await targetLocator.first().focus({ timeout: 3000 });
        }
        // Fallback: insertText works for contenteditable and focused inputs
        await page.keyboard.insertText(decision.text);
        return { success: true };
      }

      case "clear": {
        if (!targetLocator)
          return { success: false, error: "No target for clear" };
        await targetLocator.first().fill("", { timeout: 5000 });
        return { success: true };
      }

      case "pressKey": {
        const key = decision.key || "Enter";
        await page.keyboard.press(key);
        return { success: true };
      }

      case "hover": {
        if (!targetLocator)
          return { success: false, error: "No target for hover" };
        await targetLocator.first().hover({ timeout: 5000 });
        return { success: true };
      }

      case "selectOption": {
        if (!targetLocator || !decision.text) {
          return {
            success: false,
            error: "No target or text for selectOption",
          };
        }
        await targetLocator
          .first()
          .selectOption(decision.text, { timeout: 5000 });
        return { success: true };
      }

      case "scroll": {
        const direction = (decision.text || "down") as "up" | "down";
        const scrollTarget = decision.target?.id
          ? `[data-v2-id="${decision.target.id}"]`
          : undefined;
        const scrollResult = await scrollPage(page, direction, scrollTarget);
        return {
          success: scrollResult.scrolled || !scrollResult.isDeadEnd,
          error: scrollResult.isDeadEnd
            ? "Scroll reached a dead end"
            : undefined,
          scrollMetadata: {
            isDeadEnd: scrollResult.isDeadEnd,
            scrolled: scrollResult.scrolled,
          },
        };
      }

      case "wait": {
        await page.waitForTimeout(1500);
        return { success: true };
      }

      case "goBack": {
        await page.goBack({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(1000);
        return { success: true };
      }

      case "recover": {
        console.log("[V2 Loop] Executing 'recover' action: attempting to clear obstructions or refresh state.");
        const cleared = await resolveObstructions(page);
        if (!cleared) {
           await page.keyboard.press("Escape");
           await page.waitForTimeout(500);
        }
        return { success: true };
      }

      case "finish":
      case "fail":
      case "replan":
        // These are control-flow actions, not browser actions
        return { success: true };

      default:
        return { success: false, error: `Unknown action: ${decision.action}` };
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// â”€â”€â”€ Core V2 Runtime Loop â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function runV2Loop(
  jobId: string,
  url: string,
  plan: DemoPlan,
  options?: V2ExecuteOptions,
): Promise<V2ExecutionResult> {
  const guardrailConfig: GuardrailConfig = {
    ...DEFAULT_GUARDRAILS,
    ...(options?.guardrails || {}),
  };
  const guardrailState = createGuardrailState();

  const jobDir = path.join(VIDEOS_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });
  const videoPath = path.join(jobDir, "raw.webm");
  const eventsPath = path.join(jobDir, "events.json");
  const tracePath = path.join(jobDir, "v2-trace.json");

  const events: DemoEvent[] = [];
  const recentActions: ActionRecord[] = [];
  const recentActionLabels: string[] = [];
  const completedStepIds: string[] = [];
  const markStepCompleted = (stepId?: string) => {
    if (stepId && !completedStepIds.includes(stepId)) {
      completedStepIds.push(stepId);
    }
  };

  const diagnostic: RunDiagnostic = {
    jobId,
    url,
    goal: plan.goal,
    plan,
    startedAt: Date.now(),
    totalCostUsd: 0,
    steps: [],
  };

  // Fix #13: Respect capture tier â€” use shared resolveViewport
  const viewport = resolveViewport(options?.captureTier);

  let browser;
  let context: BrowserContext;
  let page: Page;
  let recordingStartedAt = guardrailState.startTime;
  const videoTimeMs = () => Math.max(0, Date.now() - recordingStartedAt);

  try {
    browser = await chromium.launch({ headless: true });

    // Fix #12: Support storageState mode
    const contextOpts: Record<string, unknown> = {
      viewport,
      recordVideo: { dir: jobDir, size: viewport },
    };

    if (options?.auth?.mode === "storageState" && options.auth.storageState) {
      contextOpts.storageState = options.auth.storageState;
    }

    // Browserbase mode â€” fail clearly
    if (options?.auth?.mode === "browserbase") {
      diagnostic.failure = createClassifiedFailure(
        FailureReason.UNSUPPORTED_WORKFLOW,
        "Browserbase session mode is not yet supported in V2 Beta.",
      );
      // Jump to finally
      return buildResult(videoPath, eventsPath, tracePath, events, diagnostic);
    }

    context = await browser.newContext(contextOpts);

    // Apply cookies after context creation
    if (options?.auth?.mode === "cookies" && options.auth.cookies?.length) {
      await context.addCookies(options.auth.cookies);
    } else if (options?.auth && 'sessionId' in options.auth) {
      await applySessionState(context, options.auth as unknown as SavedSession);
    }

    page = await context.newPage();
    recordingStartedAt = Date.now();

    // Navigate to starting URL
    console.log(`[V2 Loop] Navigating to ${url}`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(e => {
      console.warn(`[V2 Loop] page.goto timeout/error: ${e.message}, proceeding anyway.`);
    });
    await page.waitForTimeout(2000);

    events.push({
      type: "navigation",
      timestampMs: 0,
      durationMs: Math.max(1500, videoTimeMs()),
      label: `Navigate to ${url}`,
    });

    const providedSession = !!(
      (options?.auth?.mode === "cookies" && options.auth.cookies?.length) ||
      (options?.auth?.mode === "storageState" && options.auth.storageState) ||
      (options?.auth && 'sessionId' in options.auth)
    );

    let siteClassification: SiteClassification | undefined;
    if (options?.siteContext) {
      siteClassification = await classifyRuntimeSite(page, options.siteContext);
      diagnostic.siteClassification = siteClassification;
      console.log(
        `[V2 Loop] Site classification: ${siteClassification.kind} supported=${siteClassification.supported} reason="${siteClassification.reason}"`,
      );

      if (!siteClassification.supported && siteClassification.failureReason) {
        diagnostic.failure = createClassifiedFailure(
          siteClassification.failureReason,
          siteClassification.reason,
        );
        demoUnsupportedEvent(events, videoTimeMs(), siteClassification.reason);
        return buildResult(videoPath, eventsPath, tracePath, events, diagnostic);
      }

      if (
        siteClassification.kind === "auth_required" &&
        !providedSession &&
        !url.toLowerCase().includes("/login") &&
        !url.toLowerCase().includes("/signin")
      ) {
        diagnostic.failure = createClassifiedFailure(
          FailureReason.AUTH_REQUIRED,
          "This site appears to require authentication. Please connect a saved session before generating this dashboard demo.",
        );
        demoUnsupportedEvent(events, videoTimeMs(), "Authentication is required before DemoFlow can record this demo.");
        return buildResult(videoPath, eventsPath, tracePath, events, diagnostic);
      }
    }

    // Step through narrative
    let currentStepIndex = 0;
    let demoComplete = false;

    // Pre-flight Auth check
    const currentUrl = page.url().toLowerCase();
    const isLoginRoute =
      currentUrl.includes("/login") ||
      currentUrl.includes("/signin") ||
      currentUrl.includes("/auth") ||
      currentUrl.includes("/sso");

    if (
      providedSession &&
      isLoginRoute &&
      !url.toLowerCase().includes("/login") &&
      !url.toLowerCase().includes("/signin")
    ) {
      console.warn(
        "[V2 Loop] Pre-flight auth check failed: redirected to login despite provided session.",
      );
      diagnostic.failure = createClassifiedFailure(
        FailureReason.AUTH_EXPIRED,
        "The provided session appears to be expired. The dashboard redirected to a login page.",
      );
      demoComplete = true;
    } else if (
      !providedSession &&
      isLoginRoute &&
      !url.toLowerCase().includes("/login") &&
      !url.toLowerCase().includes("/signin")
    ) {
      console.warn(
        "[V2 Loop] Pre-flight auth check: login page detected without session.",
      );
      diagnostic.failure = createClassifiedFailure(
        FailureReason.AUTH_REQUIRED,
        "This site requires authentication. Please provide session cookies or storage state.",
      );
      demoComplete = true;
    }

    while (!demoComplete) {
      guardrailState.stepCount++;

      // Check guardrails
      const breach = checkGuardrails(guardrailState, guardrailConfig);
      if (breach.breached) {
        console.log(`[V2 Loop] Guardrail breach: ${breach.message}`);
        diagnostic.failure = createClassifiedFailure(
          breach.reason!,
          breach.message!,
        );
        break;
      }

      // 0. Auto-resolve overlays/obstructions (cookie banners, newsletters, modals)
      const obstructionsCleared = await resolveObstructions(page);
      if (obstructionsCleared) {
        console.log("[V2 Loop] Cleared page obstructions successfully.");
      }

      // 0.5 Check for blocking obstructions (only fail if significant viewport coverage)
      const activeObstruction = await detectObstruction(page);
      if (
        activeObstruction.hasObstruction &&
        (activeObstruction.viewportCoverage ?? 0) > 0.3
      ) {
        console.warn(
          `[V2 Loop] Unresolved obstruction detected: ${activeObstruction.type} (coverage: ${((activeObstruction.viewportCoverage ?? 0) * 100).toFixed(0)}%)`,
        );
        diagnostic.failure = createClassifiedFailure(
          FailureReason.OBSTRUCTION_UNRESOLVED,
          `Persistent obstruction (${activeObstruction.type}) blocked execution.`,
        );
        break;
      }

      // 0.8 Wait for page to stabilize â€” Fix #8: structured result
      const readiness = await waitForPageReadiness(page);
      console.log(
        `[V2 Loop] Page readiness: waited ${readiness.waitedMs}ms, loader=${readiness.sawLoader}, streaming=${readiness.sawStreaming}`,
      );

      // Inject streaming dwell event if detected
      if (readiness.sawStreaming) {
        events.push({
          type: "highlight",
          timestampMs: videoTimeMs(),
          durationMs: Math.min(readiness.waitedMs, 4000),
          label: "AI streaming / content generation detected",
          dwellReason: "Preserve meaningful generation moment",
          zoomHint: "in",
        });
      }

      const activeDemoStep: DemoStep =
        plan.narrative[currentStepIndex] ||
        plan.narrative[plan.narrative.length - 1];

      // 1. Observe (no screenshot by default â€” Fix #7)
      const observation = await observeRuntimePage(page, {
        recentActions,
        activeDemoStep: activeDemoStep,
        includeScreenshot: true,
      });

      // 2. Decide â€” Fix #4: full plan context
      const stepStart = Date.now();
      options?.onProgress?.(
        guardrailState.stepCount,
        `Step ${guardrailState.stepCount}: deciding action for "${activeDemoStep.intent}"`,
      );

      const { decision, tokensUsed, estimatedCostUsd } = await decideNextAction(
        observation,
        {
          activeDemoStep,
          recentActions: recentActionLabels,
          isRetry:
            guardrailState.retryCount > 0 && recentActionLabels.length > 0,
          retryContext:
            guardrailState.consecutiveFailures > 0
              ? `${guardrailState.consecutiveFailures} consecutive failures`
              : undefined,
          planGoal: plan.goal,
          successCriteria: plan.successCriteria,
          visualPriorities: plan.visualPriorities,
          currentStepIndex,
          totalSteps: plan.narrative.length,
          completedStepIds,
        },
      );

      guardrailState.totalCostUsd += estimatedCostUsd;

      console.log(
        `[V2 Loop] Step ${guardrailState.stepCount}: ${decision.action} (conf=${decision.confidence.toFixed(2)}) â€” ${decision.reason}`,
      );

      // Low confidence guard: re-observe or replan instead of blind action
      if (
        decision.confidence < 0.3 &&
        !["wait", "replan", "finish", "fail"].includes(decision.action)
      ) {
        console.log(
          `[V2 Loop] Confidence too low (${decision.confidence.toFixed(2)}), forcing wait`,
        );
        await page.waitForTimeout(1000);
        guardrailState.consecutiveFailures++;

        const diagStep: RunDiagnosticStep = {
          stepIndex: guardrailState.stepCount,
          timestamp: Date.now(),
          activeDemoStepId: activeDemoStep.id,
          decision,
          durationMs: Date.now() - stepStart,
          tokensUsed,
          estimatedCostUsd,
        };
        appendStepDiagnostic(diagnostic, diagStep);
        continue;
      }

      // Completion verification before accepting finish. The narrative index can lag behind the real browser state.
      if (decision.action === "finish") {
        const freshObs = await observeRuntimePage(page, {
          recentActions,
          activeDemoStep: activeDemoStep,
          includeScreenshot: true,
        });

        const completion = await verifyDemoCompletion({
          page,
          plan,
          observation: freshObs,
          currentStepIndex,
          completedStepIds,
        });

        console.log(
          `[V2 Loop] Completion verification: success=${completion.success} confidence=${completion.confidence.toFixed(2)} reason="${completion.reason}"`,
        );

        if (completion.success) {
          for (const step of plan.narrative) {
            markStepCompleted(step.id);
          }
          demoComplete = true;
          const finishTimestampMs = videoTimeMs();
          events.push({
            type: "finish",
            timestampMs: finishTimestampMs,
            durationMs: 2500,
            label: completion.reason,
          });
          await page.waitForTimeout(2200);

          const diagStep: RunDiagnosticStep = {
            stepIndex: guardrailState.stepCount,
            timestamp: Date.now(),
            activeDemoStepId: activeDemoStep.id,
            decision,
            durationMs: Date.now() - stepStart,
            tokensUsed,
            estimatedCostUsd,
          };
          appendStepDiagnostic(diagnostic, diagStep);
          break;
        }

        if (currentStepIndex < plan.narrative.length - 1) {
          console.warn(
            `[V2 Loop] Finish requested before visible completion at step ${currentStepIndex + 1}/${plan.narrative.length}. Converting to replan.`,
          );
          decision.action = "replan";
          decision.reason = `Finish not yet supported by page evidence: ${completion.reason}`;
        } else if (completion.nextRecommendation === "replan") {
          console.warn(
            `[V2 Loop] Completion verification failed. Converting finish to replan.`,
          );
          decision.action = "replan";
          decision.reason = `Completion check failed: ${completion.reason}`;
        } else if (completion.nextRecommendation === "fail") {
          console.warn(
            `[V2 Loop] Completion verification says fail: ${completion.reason}`,
          );
          diagnostic.failure = createClassifiedFailure(
            FailureReason.MODEL_UNCERTAIN,
            completion.reason,
          );
          break;
        } else {
          decision.action = "wait" as RuntimeDecision["action"];
          decision.reason = `Completion evidence insufficient, continuing: ${completion.reason}`;
        }
      }

      if (decision.action === "fail") {
        console.warn(
          `[V2 Loop] Decision engine yielded FAIL: ${decision.reason}`,
        );
        diagnostic.failure = createClassifiedFailure(
          mapDecisionToFailureReason(decision.reason, providedSession),
          decision.reason,
        );
        events.push({
          type: "failure",
          timestampMs: videoTimeMs(),
          label: decision.reason,
        });

        const diagStep: RunDiagnosticStep = {
          stepIndex: guardrailState.stepCount,
          timestamp: Date.now(),
          activeDemoStepId: activeDemoStep.id,
          decision,
          durationMs: Date.now() - stepStart,
          tokensUsed,
          estimatedCostUsd,
        };
        appendStepDiagnostic(diagnostic, diagStep);
        break;
      }

      if (decision.action === "replan") {
        guardrailState.replanCount++;
        guardrailState.consecutiveScrolls = 0;
        // Advance to next step in plan
        if (currentStepIndex < plan.narrative.length - 1) {
          currentStepIndex++;
          console.log(
            `[V2 Loop] Replanning: advancing to step ${currentStepIndex + 1}/${plan.narrative.length}`,
          );
        }
        recentActionLabels.push("replan");

        const diagStep: RunDiagnosticStep = {
          stepIndex: guardrailState.stepCount,
          timestamp: Date.now(),
          activeDemoStepId: activeDemoStep.id,
          decision,
          durationMs: Date.now() - stepStart,
          tokensUsed,
          estimatedCostUsd,
        };
        appendStepDiagnostic(diagnostic, diagStep);
        continue;
      }

      // 4. Pre-action Validation & Execution & Post-action Verification
      let actionResult: Awaited<ReturnType<typeof dispatchAction>> = {
        success: true,
        error: undefined,
        scrollMetadata: undefined,
      };

      // Phase 4: Actionability Checks
      if (
        decision.target?.id &&
        ["click", "type", "paste", "clear", "hover", "selectOption"].includes(
          decision.action,
        )
      ) {
        const targetNode = resolveTargetFromObservation(
          observation,
          decision.target.id,
        );
        if (targetNode) {
          const actReport = await checkActionability(page, targetNode);
          if (!actReport.ok) {
            if (actReport.reason?.includes("OBSTRUCTION_DETECTED")) {
              console.warn(
                `[V2 Loop] Actionability blocked by obstruction. Attempting emergency resolution...`,
              );
              const cleared = await resolveObstructions(page);
              if (cleared) {
                const actReport2 = await checkActionability(page, targetNode);
                if (!actReport2.ok) {
                  actionResult = { success: false, error: actReport2.reason };
                }
              } else {
                actionResult = { success: false, error: actReport.reason };
              }
            } else {
              console.warn(
                `[V2 Loop] Actionability check failed: ${actReport.reason}`,
              );
              actionResult = { success: false, error: actReport.reason };
            }
          }
        } else {
          actionResult = {
            success: false,
            error: `Target node not found in observation for id ${decision.target.id}`,
          };
        }
      }

      let preActionTargetSnapshot: TargetVerificationSnapshot | undefined;
      let actionStartedAtMs = videoTimeMs();
      let actionFinishedAtMs = actionStartedAtMs;

      // Capture 'before' diagnostic screenshot for important actions
      const isImportantAction = ["click", "type", "paste", "clear", "selectOption", "pressKey"].includes(decision.action);
      if (isImportantAction) {
         try {
           const beforeBuffer = await page.screenshot({ type: "jpeg", quality: 60 });
           fs.writeFileSync(path.join(jobDir, `step_${guardrailState.stepCount}_before.jpeg`), beforeBuffer);
         } catch {
           console.warn("[V2 Loop] Failed to save before screenshot");
         }
      }

      // Dispatch Browser Action
      if (actionResult.success) {
        if (decision.target?.id) {
          preActionTargetSnapshot = await captureTargetVerificationSnapshot(
            page,
            decision.target.id,
          );
        }

        actionStartedAtMs = videoTimeMs();
        const dispatchRes = await dispatchAction(page, decision, observation);
        actionFinishedAtMs = videoTimeMs();
        actionResult = dispatchRes;
      }

      // Capture 'after' diagnostic screenshot
      if (isImportantAction) {
         try {
           const afterBuffer = await page.screenshot({ type: "jpeg", quality: 60 });
           fs.writeFileSync(path.join(jobDir, `step_${guardrailState.stepCount}_after.jpeg`), afterBuffer);
         } catch {
           console.warn("[V2 Loop] Failed to save after screenshot");
         }
      }

      // Phase 5: Outcome Verification â€” Fix #2 + #3: pass activeDemoStep for stepProgress
      let verification: VerificationResult = {
        success: actionResult.success,
        reason: actionResult.error || "Action succeeded",
      };
      if (actionResult.success) {
        const outcomeReport = await verifyActionOutcome(
          page,
          decision,
          observation,
          activeDemoStep,
          1500,
          preActionTargetSnapshot,
        );
        verification = outcomeReport;
        if (!outcomeReport.success) {
          console.warn(
            `[V2 Loop] Outcome verification failed: ${outcomeReport.reason}`,
          );
          actionResult = {
            ...actionResult,
            success: false,
            error: outcomeReport.reason,
          };
        }
      }

      // Fix #10: Track scroll consecutiveness â€” only count dead-end/no-progress scrolls
      if (decision.action === "scroll") {
        const sm = actionResult.scrollMetadata;
        if (sm && !sm.scrolled) {
          guardrailState.consecutiveScrolls++;
        } else {
          guardrailState.consecutiveScrolls = 0;
        }
      } else {
        guardrailState.consecutiveScrolls = 0;
      }

      // 5. Record outcome
      const actionRecord: ActionRecord = {
        timestamp: Date.now(),
        action: decision.action,
        target: decision.target?.id,
        success: actionResult.success,
        error: actionResult.error,
      };

      const scrollMetadata = actionResult.scrollMetadata;
      recentActions.push(actionRecord);
      recentActionLabels.push(
        `${decision.action}${decision.target?.id ? ` on ${decision.target.id}` : ""}: ${actionResult.success ? "ok" : "FAIL"}`,
      );

      // Keep recent actions bounded
      if (recentActions.length > 10) recentActions.shift();
      if (recentActionLabels.length > 10) recentActionLabels.shift();

      if (actionResult.success) {
        guardrailState.consecutiveFailures = 0;
        guardrailState.retryCount = 0;

        // Enrich DemoEvent with target information for rich video zoom/pans
        const eventType = mapActionToEventType(decision.action);
        let targetMetadata: DemoEvent["target"] = undefined;
        let zoomHint: DemoEvent["zoomHint"] = undefined;

        if (decision.target?.id) {
          const matchedNode = resolveTargetFromObservation(
            observation,
            decision.target.id,
          );
          if (matchedNode) {
            targetMetadata = {
              role: matchedNode.role,
              text: matchedNode.text,
              bbox: matchedNode.boundingBox,
              confidence: decision.confidence,
            };
          } else {
            targetMetadata = {
              confidence: decision.confidence,
            };
          }

          if (decision.action === "type" || decision.action === "paste") {
            zoomHint = "macro";
          } else if (
            decision.action === "click" ||
            decision.action === "selectOption"
          ) {
            zoomHint = "in";
          }
        } else if (decision.action === "scroll") {
          zoomHint = "out";
        }

        events.push({
          type: eventType,
          timestampMs: actionStartedAtMs,
          durationMs: Math.max(500, actionFinishedAtMs - actionStartedAtMs),
          label: decision.reason,
          target: targetMetadata,
          demoStepId: activeDemoStep.id,
          visualIntent: activeDemoStep.visualGoal,
          dwellReason: decision.expectedOutcome,
          zoomHint,
          scrollMetadata,
        });

        // Implicit Dwells: If the action was generative or required a loader, inject a highlight dwell
        const outcomeLower = decision.expectedOutcome.toLowerCase();
        if (
          outcomeLower.includes("generate") ||
          outcomeLower.includes("stream") ||
          outcomeLower.includes("load") ||
          outcomeLower.includes("complete")
        ) {
          events.push({
            type: "highlight",
            timestampMs: actionFinishedAtMs + 500,
            durationMs: 3000,
            label: `Dwell for: ${decision.expectedOutcome}`,
            target: targetMetadata,
            demoStepId: activeDemoStep.id,
            visualIntent: activeDemoStep.visualGoal,
            dwellReason: "Preserve meaningful generation/loading moment",
            zoomHint: "in",
          });
        }

        // Fix #3: Evidence-based step advancement (replaces keyword matching)
        if (verification.stepProgress === "advance") {
          markStepCompleted(activeDemoStep.id);
          if (currentStepIndex < plan.narrative.length - 1) {
            currentStepIndex++;
            console.log(
              `[V2 Loop] Verifier-driven advance to narrative step ${currentStepIndex + 1}/${plan.narrative.length}`,
            );
          }
        }
      } else {
        guardrailState.consecutiveFailures++;
        guardrailState.retryCount++;
        console.warn(
          `[V2 Loop] Action/verification failed: ${actionResult.error}`,
        );
      }

      // Allow DOM to settle after action
      await page.waitForTimeout(500);

      // 6. Log diagnostic step
      const diagStep: RunDiagnosticStep = {
        stepIndex: guardrailState.stepCount,
        timestamp: Date.now(),
        activeDemoStepId: activeDemoStep.id,
        decision,
        verification: {
          success: verification.success,
          reason: verification.reason,
          nextRecommendation: actionResult.success ? "continue" : "retry",
        },
        durationMs: Date.now() - stepStart,
        tokensUsed,
        estimatedCostUsd,
      };
      appendStepDiagnostic(diagnostic, diagStep);
    }
  } catch (err) {
    console.error(`[V2 Loop] Fatal error:`, err);
    if (!diagnostic.failure) {
      diagnostic.failure = createClassifiedFailure(
        FailureReason.UNKNOWN,
        err instanceof Error ? err.message : String(err),
      );
    }
  } finally {
    // Finalize diagnostic
    diagnostic.finishedAt = Date.now();

    // Save video
    try {
      if (page!) {
        const videoObj = page.video();
        if (videoObj) {
          await page.close();
          const savedPath = await videoObj.path();
          if (
            savedPath &&
            fs.existsSync(savedPath) &&
            savedPath !== videoPath
          ) {
            fs.renameSync(savedPath, videoPath);
          }
        } else {
          await page.close();
        }
      }
    } catch (e) {
      console.warn(
        "[V2 Loop] Error saving video:",
        e instanceof Error ? e.message : e,
      );
    }

    try {
      if (context!) await context.close();
    } catch {}
    try {
      if (browser) await browser.close();
    } catch {}

    // Save events using rich recording metadata mapping to produce backward-compatible Remotion EventLogs
    const lastEventEnd = events.reduce(
      (latest, event) => Math.max(latest, event.timestampMs + (event.durationMs ?? 1000)),
      0,
    );
    const finalDuration = Math.max(videoTimeMs(), lastEventEnd + 500);
    const finalEventLog = buildEventLog(events, finalDuration, url, viewport);
    fs.writeFileSync(eventsPath, JSON.stringify(finalEventLog, null, 2));

    // Save diagnostic trace (redacted)
    saveDiagnosticTrace(diagnostic, tracePath);
  }

  return buildResult(videoPath, eventsPath, tracePath, events, diagnostic);
}

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function buildResult(
  videoPath: string,
  eventsPath: string,
  tracePath: string,
  events: DemoEvent[],
  diagnostic: RunDiagnostic,
): V2ExecutionResult {
  const duration = (diagnostic.finishedAt || Date.now()) - diagnostic.startedAt;
  const success = !diagnostic.failure;
  return {
    videoPath,
    eventsPath,
    tracePath,
    duration,
    events,
    diagnostic,
    success,
    failureReason: diagnostic.failure?.reason,
    failureMessage: diagnostic.failure?.message,
  };
}

function demoUnsupportedEvent(
  events: DemoEvent[],
  timestampMs: number,
  label: string,
): void {
  events.push({
    type: "failure",
    timestampMs,
    label,
  });
}

function mapActionToEventType(action: string): DemoEvent["type"] {
  switch (action) {
    case "click":
      return "click";
    case "type":
    case "paste":
    case "clear":
      return "type";
    case "scroll":
      return "scroll";
    case "wait":
      return "wait";
    case "goBack":
    case "hover":
    case "selectOption":
    case "pressKey":
      return "click"; // mapped to click for event log
    case "recover":
      return "recovery";
    default:
      return "click";
  }
}

function mapDecisionToFailureReason(
  reason: string,
  sessionProvided: boolean,
): FailureReason {
  const lower = reason.toLowerCase();
  if (
    lower.includes("auth") ||
    lower.includes("login") ||
    lower.includes("sign in")
  ) {
    return sessionProvided
      ? FailureReason.AUTH_EXPIRED
      : FailureReason.AUTH_REQUIRED;
  }
  if (lower.includes("captcha") || lower.includes("bot"))
    return FailureReason.BOT_PROTECTION_DETECTED;
  if (lower.includes("canvas")) return FailureReason.CANVAS_UNSUPPORTED;
  if (lower.includes("iframe")) return FailureReason.IFRAME_UNSUPPORTED;
  if (lower.includes("loading") || lower.includes("stuck"))
    return FailureReason.PAGE_STILL_LOADING;
  if (lower.includes("not found") || lower.includes("cannot find"))
    return FailureReason.TARGET_NOT_FOUND;
  if (
    lower.includes("obstruct") ||
    lower.includes("overlay") ||
    lower.includes("modal")
  )
    return FailureReason.OBSTRUCTION_UNRESOLVED;
  return FailureReason.UNSUPPORTED_WORKFLOW;
}
