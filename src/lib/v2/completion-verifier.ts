import { Page } from "playwright";
import { DemoPlan, RuntimeObservation } from "./types";
import OpenAI from "openai";
import { z } from "zod";
import { isOpenRouter, getPrimaryModel } from "@/lib/model-config";
import { trackOpenAICall } from "@/lib/cost-tracker";

// ─── Completion Verification ────────────────────────────────────────

export interface CompletionVerification {
  success: boolean;
  confidence: number;
  reason: string;
  evidence: string[];
  nextRecommendation: "continue" | "replan" | "fail";
}

const CompletionSchema = z.object({
  success: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
  evidence: z.array(z.string()),
  nextRecommendation: z.enum(["continue", "replan", "fail"])
});

/**
 * Verify that the demo has genuinely completed by checking visible page
 * evidence against the plan's success criteria and visual priorities.
 *
 * This now uses the Vision LLM to organically check the screen.
 */
export async function verifyDemoCompletion(args: {
  page: Page;
  plan: DemoPlan;
  observation: RuntimeObservation;
  currentStepIndex: number;
  completedStepIds: string[];
}): Promise<CompletionVerification> {
  const { plan, observation, currentStepIndex, completedStepIds } = args;
  
  const totalSteps = plan.narrative.length;
  const onFinalStep = currentStepIndex >= totalSteps - 1;

  if (!onFinalStep) {
    return {
      success: false,
      confidence: 0,
      reason: `Only on step ${currentStepIndex + 1}/${totalSteps}. Completed ${completedStepIds.length}/${totalSteps} narrative steps so far.`,
      evidence: [],
      nextRecommendation: "continue",
    };
  }

  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey || !observation.screenshot) {
    return {
      success: false,
      confidence: 0,
      reason: "Missing API key or screenshot for vision completion verification.",
      evidence: [],
      nextRecommendation: "replan",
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
  
  const model = getPrimaryModel();

  const userPrompt = `You are evaluating if a browser automation demo has successfully completed its goal.
Target Goal: ${plan.goal}
Success Criteria:
${plan.successCriteria.map(c => "- " + c).join("\n")}

Visual Priorities to look for:
${plan.visualPriorities.map(c => "- " + c).join("\n")}

Look at the screenshot of the current page. Are the success criteria visibly met? 
If yes, set success to true. If they are mostly met but something minor is missing, you can set success to true but note it in evidence. 
If the primary success criteria are NOT met, set success to false and recommend 'replan'.

You MUST return a JSON object exactly matching this schema:
{
  "success": boolean,
  "confidence": number (0 to 1),
  "reason": string (short explanation),
  "evidence": string[] (list of visual proofs),
  "nextRecommendation": "continue" | "replan" | "fail"
}`;

  try {
    const response = await client.chat.completions.create({
      model,
      messages: [
        { 
          role: "user", 
          content: [
            { type: "text", text: userPrompt },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${observation.screenshot.toString("base64")}`,
                detail: "high"
              }
            }
          ]
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_completion_tokens: 500,
    });

    if (response.usage) {
      trackOpenAICall(model, response.usage);
    }

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("Empty response");
    
    const parsed = JSON.parse(content);
    const result = CompletionSchema.safeParse(parsed);
    
    if (!result.success) {
      console.warn("[CompletionVerifier V2] Zod validation failed:", result.error.errors);
      return {
        success: false,
        confidence: 0,
        reason: "Vision model returned malformed schema.",
        evidence: [],
        nextRecommendation: "replan",
      };
    }
    
    return result.data;
  } catch (err) {
    console.warn("[CompletionVerifier V2] Vision model failed:", err);
    return {
      success: false,
      confidence: 0,
      reason: "Vision model verification failed",
      evidence: [],
      nextRecommendation: "replan",
    };
  }
}
