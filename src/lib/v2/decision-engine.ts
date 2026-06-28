import OpenAI from "openai";
import { z } from "zod";
import { RuntimeDecision, RuntimeObservation, DemoStep } from "./types";
import { isOpenRouter, getPrimaryModel } from "@/lib/model-config";
import { trackOpenAICall } from "@/lib/cost-tracker";

// ─── Zod schema for structured output ───────────────────────────────
const RuntimeDecisionSchema = z.object({
  action: z.enum([
    "click", "type", "paste", "clear", "pressKey", "hover",
    "selectOption", "scroll", "wait", "goBack", "replan",
    "finish", "fail",
  ]),
  targetId: z.string().nullable().optional(),
  text: z.string().nullable().optional(),
  key: z.string().nullable().optional(),
  reason: z.string(),
  expectedOutcome: z.string(),
  confidence: z.number().min(0).max(1),
});

// ─── System prompt ──────────────────────────────────────────────────
const DECISION_SYSTEM_PROMPT = `You are the DemoFlow V2 Runtime Decision Engine.
You receive a snapshot of the current browser page (interactive elements, scroll state, page state, visible text) and the current narrative demo step the agent is trying to accomplish.

Your job: decide the single next micro-action the browser agent should take.

Rules:
1. Pick EXACTLY ONE action from: click, type, paste, clear, pressKey, hover, selectOption, scroll, wait, goBack, replan, finish, fail.
2. You are looking at a screenshot with bright pink bounding boxes and numbered tags (e.g., [ 42 ]).
3. For click/type/hover/selectOption/clear, you MUST provide targetId — the exact number inside the tag of the element you want to interact with, prepended with "v2-node-" (e.g., "v2-node-42"). If the tag says "42", your targetId MUST be "v2-node-42".
4. For type/paste, provide the text to enter in the "text" field.
5. For pressKey, provide the key name in the "key" field (e.g. "Enter", "Escape", "Tab").
6. For scroll, provide direction in the "text" field: "down", "up", or a specific element selector to scroll into view.
7. For wait, the agent will pause briefly for page loading/transitions.
8. Use "replan" only when the current demo step seems impossible from the current page state.
9. Use "finish" when the demo plan's success criteria appear met.
10. Use "fail" only when the situation is clearly unrecoverable (bot protection, canvas app, auth wall, etc.). Provide a clear reason.
11. NEVER perform destructive actions (delete, remove, reset, drop) unless the demo goal explicitly requires it.
12. If confidence is below 0.4, prefer "wait" or "replan" over a risky action.
13. Keep reasons concise (one sentence).
14. Do NOT return "finish" unless you can see visible evidence that the success criteria are met on the current page.
44. If a cookie banner, pop-up, or unexpected modal is visibly blocking your goal, use the "click" action to organically close or dismiss it before proceeding.
45. CRITICAL LOOP BREAKER: If your "Recent Actions" show you repeating the exact same action (like "pressKey" multiple times in a row) with no effect, YOU ARE IN A LOOP. You MUST 'replan' or try a completely different approach. Do NOT repeat the same failing action.

Return ONLY a JSON object matching this schema:
{
  "action": "<action>",
  "targetId": "<optional id>",
  "text": "<optional text>",
  "key": "<optional key>",
  "reason": "<why this action>",
  "expectedOutcome": "<what should change>",
  "confidence": <0..1>
}`;

export interface DecisionContext {
  activeDemoStep: DemoStep;
  recentActions: string[];
  retryContext?: string;
  isRetry: boolean;
  /** Full demo goal from the plan */
  planGoal: string;
  /** Criteria that must be visibly satisfied before finishing */
  successCriteria: string[];
  /** Visual elements to prioritize */
  visualPriorities: string[];
  /** Current step index (0-based) */
  currentStepIndex: number;
  /** Total number of narrative steps */
  totalSteps: number;
  /** IDs of steps already completed */
  completedStepIds: string[];
}

export interface DecisionResult {
  decision: RuntimeDecision;
  tokensUsed: number;
  estimatedCostUsd: number;
}

/**
 * Build a compact text representation of the observation for the decision model.
 * Excludes the screenshot base64 to keep the text prompt small.
 */
function buildObservationPrompt(obs: RuntimeObservation): string {
  const elements = obs.interactiveElements
    .slice(0, 100)
    .map(el => `  [${el.id}] ${el.role} "${el.text}" bbox=(${el.boundingBox.x},${el.boundingBox.y},${el.boundingBox.width}x${el.boundingBox.height}) visible=${el.isVisible} enabled=${el.isEnabled}`)
    .join("\n");

  const textSample = obs.visibleText.slice(0, 50).join(" | ");

  return `URL: ${obs.url}
Page State: loading=${obs.pageState.isLoading}, streaming=${obs.pageState.isStreaming}, hasModal=${obs.pageState.hasModal}
Scroll: y=${obs.scrollState.y}/${obs.scrollState.scrollHeight} (viewport ${obs.scrollState.clientHeight}px)

Interactive Elements (${obs.interactiveElements.length} total):
${elements || "  (none found)"}

Visible Text Sample: ${textSample || "(none)"}`;
}

/**
 * Query the model with a structured output schema to get the next action.
 */
export async function decideNextAction(
  observation: RuntimeObservation,
  context: DecisionContext
): Promise<DecisionResult> {
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    // Return a fail decision if no API key
    return {
      decision: {
        action: "fail",
        reason: "No model API key configured",
        expectedOutcome: "N/A",
        confidence: 1.0,
      },
      tokensUsed: 0,
      estimatedCostUsd: 0,
    };
  }

  const client = new OpenAI({
    apiKey,
    ...(isOpenRouter() ? {
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": "https://demoflow.ai",
        "X-Title": "DemoFlow AI",
      },
    } : {}),
  });

  const model = process.env.DEMOFLOW_DECISION_MODEL || getPrimaryModel();

  const observationText = buildObservationPrompt(observation);

  const userPrompt = `Demo Goal: ${context.planGoal}
Success Criteria: ${context.successCriteria.join("; ")}
Visual Priorities: ${context.visualPriorities.join(", ")}
Progress: Step ${context.currentStepIndex + 1} of ${context.totalSteps} | Completed: ${context.completedStepIds.join(", ") || "(none)"}

Current Demo Step:
  ID: ${context.activeDemoStep.id}
  Intent: ${context.activeDemoStep.intent}
  Visual Goal: ${context.activeDemoStep.visualGoal}
  Expected State: ${context.activeDemoStep.expectedState || "N/A"}

Recent Actions: ${context.recentActions.slice(-5).join(" → ") || "(none)"}
${context.retryContext ? `\nRetry Context: ${context.retryContext}` : ""}
${context.isRetry ? "\nThis is a RETRY — the previous attempt at this action failed. Try a different approach." : ""}

${observationText}

Decide the next micro-action.`;

  try {
    const response = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: DECISION_SYSTEM_PROMPT },
        { 
          role: "user", 
          content: [
            { type: "text", text: userPrompt },
            ...(observation.screenshot ? [{
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${observation.screenshot.toString("base64")}`,
                detail: "high"
              }
            } as const] : [])
          ]
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_completion_tokens: 800,
    });

    const tokensUsed = (response.usage?.prompt_tokens ?? 0) + (response.usage?.completion_tokens ?? 0);
    const estimatedCostUsd = tokensUsed * 0.000002; // rough estimate

    if (response.usage) {
      trackOpenAICall(model, response.usage);
    }

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return {
        decision: { action: "wait", reason: "Empty model response", expectedOutcome: "Retry on next loop", confidence: 0.2 },
        tokensUsed,
        estimatedCostUsd,
      };
    }

    const parsed = JSON.parse(content);
    const validated = RuntimeDecisionSchema.safeParse(parsed);

    if (!validated.success) {
      console.warn("[DecisionEngine V2] Invalid schema from model:", validated.error.message);
      return {
        decision: { action: "wait", reason: "Model returned invalid schema", expectedOutcome: "Re-observe", confidence: 0.1 },
        tokensUsed,
        estimatedCostUsd,
      };
    }

    const decision: RuntimeDecision = {
      action: validated.data.action,
      target: validated.data.targetId ? { id: validated.data.targetId } : undefined,
      text: validated.data.text ?? undefined,
      key: validated.data.key ?? undefined,
      reason: validated.data.reason,
      expectedOutcome: validated.data.expectedOutcome,
      confidence: validated.data.confidence,
    };

    return { decision, tokensUsed, estimatedCostUsd };
  } catch (err) {
    console.warn("[DecisionEngine V2] Model call failed:", err instanceof Error ? err.message : err);
    return {
      decision: { action: "wait", reason: `Model error: ${err instanceof Error ? err.message : "unknown"}`, expectedOutcome: "Retry", confidence: 0.1 },
      tokensUsed: 0,
      estimatedCostUsd: 0,
    };
  }
}
