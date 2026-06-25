import OpenAI from "openai";
import { z } from "zod";
import { DemoPlan, FailureReason } from "./types";
import { isOpenRouter, getPrimaryModel } from "@/lib/model-config";
import { trackOpenAICall } from "@/lib/cost-tracker";

// ─── Custom Planner Error ───────────────────────────────────────────
export class PlannerError extends Error {
  constructor(
    public reason: FailureReason,
    message: string,
    public technicalDetails?: string
  ) {
    super(message);
    this.name = "PlannerError";
  }
}

// ─── Planner Prompting Constants ────────────────────────────────────
const PLANNER_SYSTEM_PROMPT = `You are the DemoFlow V2 Demo Planner.
Your job is to convert a user's high-level demo goal and target website into a highly structured, narrative-driven DemoPlan.

The DemoPlan will guide a browser automation agent to execute the demo.
The plan must be narrative-oriented and tell a clean, simple story. Do NOT invent brittle selector/action scripts. Focus on visual priorities and success criteria.

Rules for planning:
1. Narrative steps: Specify 3-6 clear narrative steps. Each step must have a unique ID, a clear 'intent' (what needs to happen), and a 'visualGoal' (what should be emphasized visually or zoomed/dwelled upon).
2. Visual priorities: List 2-4 important visual items on the page (e.g. "pricing cards", "revenue chart", "generation result area") that need to be captured clearly.
3. Success criteria: List 1-3 concrete checks to verify that the demo succeeded (e.g. "The pricing page URL is active", "A search result list is visible").
4. Constraints: List 1-3 operational constraints (e.g. "Do not click unrelated navigation links", "Avoid sub-menus unless necessary").
5. Safety: NEVER plan destructive actions (e.g. deleting users, resetting databases, wiping accounts).
6. Grounding: If site headings, CTAs, or other contexts are provided, ground the plan in these real elements. Do not assume arbitrary sections exist if site context indicates otherwise.

Unclear User Goals:
- If the user's goal/prompt is completely unclear, nonsensical, irrelevant to a web-based showcase demo, or impossible to turn into a browser execution narrative, you MUST return a structured error with error="USER_GOAL_UNCLEAR" and a helpful message explaining why.

You must return a JSON object conforming exactly to one of the following schemas:

On success, a valid plan:
{
  "goal": "Demonstrate the analytics chart",
  "targetAudience": "Product Managers",
  "narrative": [
    { "id": "step-1", "intent": "Navigate to dashboard", "visualGoal": "Show overall metrics load", "expectedState": "Dashboard fully visible" }
  ],
  "successCriteria": ["Metrics cards loaded", "Analytics chart visible"],
  "visualPriorities": ["analytics chart", "sidebar"],
  "constraints": ["Do not edit or delete any analytics records"]
}

On user prompt failure:
{
  "error": "USER_GOAL_UNCLEAR",
  "message": "A detailed explanation of why the user's prompt cannot be converted into a demo plan."
}`;

// ─── Zod Schema Definitions ─────────────────────────────────────────
const DemoStepSchema = z.object({
  id: z.string(),
  intent: z.string(),
  visualGoal: z.string(),
  expectedState: z.string().optional()
});

const DemoPlanSchema = z.object({
  goal: z.string(),
  targetAudience: z.string().optional(),
  narrative: z.array(DemoStepSchema).min(1).max(10),
  successCriteria: z.array(z.string()).min(1),
  visualPriorities: z.array(z.string()).min(1),
  constraints: z.array(z.string())
});

const PlannerErrorResponseSchema = z.object({
  error: z.enum(["USER_GOAL_UNCLEAR", "MODEL_UNCERTAIN"]),
  message: z.string()
});

const PlannerResponseSchema = z.union([DemoPlanSchema, PlannerErrorResponseSchema]);

export interface PlannerContext {
  audience?: string;
  productContext?: string;
  siteHeadings?: string[];
  siteCTAs?: string[];
  lastError?: string;
}

// ─── Safe Fallback Plan Generator ──────────────────────────────────
export function createSafeFallbackPlan(url: string, goal: string): DemoPlan {
  return {
    goal: goal || "Explore site navigation and key features",
    targetAudience: "General Audience",
    narrative: [
      {
        id: "step-1",
        intent: `Navigate to the landing page at ${url} and wait for elements to load`,
        visualGoal: "Showcase the primary header and above-the-fold value proposition"
      },
      {
        id: "step-2",
        intent: "Identify and click the primary call to action (CTA) or explore navigation menus",
        visualGoal: "Focus on primary transition page or product highlights"
      },
      {
        id: "step-3",
        intent: "Observe and highlight the main content section of the page",
        visualGoal: "Highlight core page structure and features"
      }
    ],
    successCriteria: [
      "The starting URL resolves successfully",
      "Core CTA or main container is visible"
    ],
    visualPriorities: [
      "primary CTA",
      "main header",
      "key benefit section"
    ],
    constraints: [
      "Do not perform any destructive actions or navigate outside the main domain"
    ]
  };
}

// ─── Core Planner Invocation ────────────────────────────────────────
export async function createDemoPlan(
  url: string,
  goal: string,
  context?: PlannerContext
): Promise<DemoPlan> {
  // Validate that a goal was actually provided
  if (!goal || goal.trim().length === 0) {
    throw new PlannerError(
      FailureReason.USER_GOAL_UNCLEAR,
      "The demo goal was empty. Please specify what you would like to showcase in the demo video."
    );
  }

  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new PlannerError(
      FailureReason.UNKNOWN,
      "No model API key is configured. Please check environment configurations."
    );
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
  
  const model = getPrimaryModel();

  // Build the user context prompt fragment
  let contextFragment = "";
  if (context) {
    if (context.audience) contextFragment += `\nTarget Audience: ${context.audience}`;
    if (context.productContext) contextFragment += `\nProduct Context: ${context.productContext}`;
    if (context.siteHeadings && context.siteHeadings.length > 0) {
      contextFragment += `\nSite Headings Found: ${context.siteHeadings.slice(0, 10).join(", ")}`;
    }
    if (context.siteCTAs && context.siteCTAs.length > 0) {
      contextFragment += `\nSite Primary CTAs Found: ${context.siteCTAs.slice(0, 5).join(", ")}`;
    }
    if (context.lastError) {
      contextFragment += `\n\n[RETRIED ACTION PLAN FAILURE] Previous attempt failed with: ${context.lastError}. Adjust the visual goals and narratives to bypass this issue.`;
    }
  }

  const userPrompt = `Target URL: ${url}\nDemo Goal: ${goal}${contextFragment}\n\nGenerate the DemoPlan JSON object.`;

  try {
    console.log(`[Planner V2] Launching demo-planner via model: ${model}`);
    const response = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: PLANNER_SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_completion_tokens: 1500
    });

    if (response.usage) {
      trackOpenAICall(model, response.usage);
    }

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Received empty completion response from model");
    }

    const parsedJson = JSON.parse(content);
    const parsedSchema = PlannerResponseSchema.safeParse(parsedJson);

    if (!parsedSchema.success) {
      console.warn("[Planner V2] Received invalid schema from model. Attempting fallback recovery.");
      return createSafeFallbackPlan(url, goal);
    }

    const result = parsedSchema.data;

    // Check for explicit error responses
    if ("error" in result) {
      const reason = 
        result.error === "USER_GOAL_UNCLEAR" 
          ? FailureReason.USER_GOAL_UNCLEAR 
          : FailureReason.MODEL_UNCERTAIN;
      throw new PlannerError(reason, result.message);
    }

    console.log(`[Planner V2] Generated valid plan with ${result.narrative.length} narrative steps.`);
    return result as DemoPlan;

  } catch (err) {
    if (err instanceof PlannerError) {
      throw err;
    }

    console.warn(
      `[Planner V2] Model exception or JSON failure: ${
        err instanceof Error ? err.message : err
      }. Reverting to safe fallback plan.`
    );
    return createSafeFallbackPlan(url, goal);
  }
}
