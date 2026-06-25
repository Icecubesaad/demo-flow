import { FailureReason } from "./types";

export interface GuardrailConfig {
  maxSteps: number;
  maxTimeMs: number;
  maxRetries: number;
  maxConsecutiveFailures: number;
  maxReplans: number;
  maxConsecutiveScrolls: number;
  maxCostUsd: number;
}

export const DEFAULT_GUARDRAILS: GuardrailConfig = {
  maxSteps: 40,
  maxTimeMs: 5 * 60 * 1000, // 5 minutes
  maxRetries: 3,
  maxConsecutiveFailures: 5,
  maxReplans: 3,
  maxConsecutiveScrolls: 10,
  maxCostUsd: 0.50,
};

export interface GuardrailState {
  stepCount: number;
  startTime: number;
  retryCount: number;
  consecutiveFailures: number;
  replanCount: number;
  consecutiveScrolls: number;
  totalCostUsd: number;
}

export function createGuardrailState(): GuardrailState {
  return {
    stepCount: 0,
    startTime: Date.now(),
    retryCount: 0,
    consecutiveFailures: 0,
    replanCount: 0,
    consecutiveScrolls: 0,
    totalCostUsd: 0,
  };
}

export interface GuardrailBreachResult {
  breached: boolean;
  reason?: FailureReason;
  message?: string;
}

/**
 * Check whether any guardrail has been breached.
 * Called at the top of every loop iteration.
 */
export function checkGuardrails(
  state: GuardrailState,
  config: GuardrailConfig = DEFAULT_GUARDRAILS
): GuardrailBreachResult {
  if (state.stepCount >= config.maxSteps) {
    return {
      breached: true,
      reason: FailureReason.STEP_BUDGET_EXCEEDED,
      message: `Step budget exceeded: ${state.stepCount} steps taken (max ${config.maxSteps}).`,
    };
  }

  const elapsed = Date.now() - state.startTime;
  if (elapsed >= config.maxTimeMs) {
    return {
      breached: true,
      reason: FailureReason.STEP_BUDGET_EXCEEDED,
      message: `Time budget exceeded: ${Math.round(elapsed / 1000)}s elapsed (max ${Math.round(config.maxTimeMs / 1000)}s).`,
    };
  }

  if (state.consecutiveFailures >= config.maxConsecutiveFailures) {
    return {
      breached: true,
      reason: FailureReason.TARGET_NOT_ACTIONABLE,
      message: `${state.consecutiveFailures} consecutive action failures. The page may not be responding as expected.`,
    };
  }

  if (state.replanCount >= config.maxReplans) {
    return {
      breached: true,
      reason: FailureReason.MODEL_UNCERTAIN,
      message: `Replan limit reached (${state.replanCount}). The agent could not find a viable path.`,
    };
  }

  if (state.consecutiveScrolls >= config.maxConsecutiveScrolls) {
    return {
      breached: true,
      reason: FailureReason.TARGET_NOT_FOUND,
      message: `Scroll limit reached (${state.consecutiveScrolls}). Target element not found after exhaustive scrolling.`,
    };
  }

  if (state.totalCostUsd >= config.maxCostUsd) {
    return {
      breached: true,
      reason: FailureReason.STEP_BUDGET_EXCEEDED,
      message: `Model cost ceiling reached: $${state.totalCostUsd.toFixed(4)} (max $${config.maxCostUsd.toFixed(2)}).`,
    };
  }

  return { breached: false };
}
