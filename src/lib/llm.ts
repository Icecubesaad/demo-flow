import OpenAI from "openai";
import { z } from "zod";
import { StepInstruction, StepAction } from "@/remotion/types";
import { trackOpenAICall } from "@/lib/cost-tracker";
import { SiteContext, siteContextPromptFragment } from "@/lib/site-analyzer";

// ─── Action alias map ──────────────────────────────────────────────
// LLMs sometimes invent action names. This normalizes ANY reasonable
// alias to our canonical StepAction names so we never drop a step.
const ACTION_ALIASES: Record<string, StepAction> = {
  // Canonical
  navigate: "navigate", click: "click",
  scroll: "scroll", scrollto: "scrollTo", type: "type",
  wait: "wait", screenshot: "screenshot",
  hover: "hover", select: "select",
  keycombo: "keyCombo", submit: "submit",
  waitfor: "waitFor", highlight: "highlight",
  // Scroll aliases → scrollTo
  scrolltill: "scrollTo", scrolluntil: "scrollTo",
  scrolldown: "scrollTo", scrolldownto: "scrollTo",
  scrolldowntill: "scrollTo", scrolldownuntil: "scrollTo",
  scrollintoview: "scrollTo",
  // Click aliases
  tap: "click", press: "click",
  // Type aliases
  input: "type", fill: "type", enter: "type",
  // Wait aliases
  pause: "wait", sleep: "wait", delay: "wait",
  // Screenshot aliases
  capture: "screenshot", snap: "screenshot",
  // Navigate aliases
  goto: "navigate", open: "navigate", visit: "navigate",
};

function normalizeAction(raw: string): StepAction | null {
  const key = raw.toLowerCase().replace(/[-_\s]/g, "");
  return ACTION_ALIASES[key] ?? null;
}

const SYSTEM_PROMPT = `You generate browser automation steps from a user's flow description.

ABSOLUTE RULE — FOLLOW THE USER'S DESCRIPTION EXACTLY:
- Output ONLY the actions the user explicitly described.
- DO NOT invent, add, or infer ANY action not mentioned.
- DO NOT add sign-in, login, email, password, or signup steps unless explicitly mentioned.
- DO NOT add click steps unless the user explicitly says "click" or "press".
- DO NOT add scroll steps unless the user explicitly says "scroll".
- DO NOT add hover steps unless the user explicitly says "hover".
- If the user describes 3 actions, output exactly 3 action steps (plus structural wait/screenshot steps).
- NEVER add extra clicks, extra scrolls, or extra navigation beyond what the user described.

Step types:
1. { "action": "navigate", "url": "https://..." } — always first
2. { "action": "click", "description": "Get Started button", "label": "Click Get Started" }
3. { "action": "scroll", "pixels": 400, "label": "Scroll down" } — BLIND scroll by fixed pixels. Use ONLY for vague scrolling with no named target.
4. { "action": "scrollTo", "description": "New Arrivals section", "label": "Scroll to New Arrivals" } — SMART scroll that keeps scrolling until the named section/element is visible on screen. No maximum scroll limit — stops when target found OR page bottom.
5. { "action": "type", "description": "search input field", "value": "query", "label": "Type search" }
6. { "action": "wait", "duration": 2000 }
7. { "action": "screenshot", "label": "page loaded" }
8. { "action": "waitFor", "waitForType": "text", "waitForValue": "regenerate", "maxWaitMs": 30000, "label": "Wait for response" } — wait for text/element to appear or disappear. Use AFTER triggering an action that produces async content (submit, click Generate/Send).
9. { "action": "highlight", "description": "AI response", "duration": 2000, "label": "Highlight response" } — zoom into an element WITHOUT clicking, for visual emphasis.
10. { "action": "submit", "label": "Press Enter" } — press Enter on focused element. Use after "type" to submit forms.
11. { "action": "hover", "description": "Pricing menu item", "duration": 1000, "label": "Hover over Pricing" } — move cursor over element to reveal hover-only menus.
12. { "action": "select", "description": "Country dropdown", "text": "United States", "label": "Select United States" } — pick option from a <select> dropdown.
13. { "action": "keyCombo", "text": "Control+K", "label": "Open command palette" } — keyboard shortcut.

CRITICAL — "scroll" vs "scrollTo":
- Use "scrollTo" whenever the user names a SPECIFIC destination: "scroll to New Arrivals", "scroll down till pricing", "go to the footer"
- Use "scroll" ONLY for vague scrolling: "scroll down a bit", "scroll through the page"
- When in doubt, prefer scrollTo.

STRUCTURAL STEPS (these are required framing, NOT user actions):
- Start with: navigate, wait 2000ms, screenshot.
- Add wait (800-1500ms) between user actions for pacing.
- Add screenshot after the final user action.
- These waits/screenshots are STRUCTURAL — they do not count as user-described actions.

For click/type/scrollTo, use "description" in plain English. No CSS selectors.
Output ONLY the JSON array. No markdown fences. No explanation.

Example — "scroll down till New Arrivals, click first product":
[
  { "action": "navigate", "url": "https://example.com" },
  { "action": "wait", "duration": 2000 },
  { "action": "screenshot", "label": "homepage loaded" },
  { "action": "scrollTo", "description": "New Arrivals", "label": "Scroll to New Arrivals" },
  { "action": "wait", "duration": 1000 },
  { "action": "screenshot", "label": "New Arrivals section" },
  { "action": "click", "description": "first product card in New Arrivals", "label": "Click first product" },
  { "action": "wait", "duration": 1000 },
  { "action": "screenshot", "label": "Product page" }
]`;

// Fallback model — gpt-4.1-mini is cheap and reliable for structured output
const FALLBACK_MODEL = "openai/gpt-4.1-mini";

function isOpenRouter(): boolean {
  return !process.env.OPENAI_API_KEY && !!process.env.OPENROUTER_API_KEY;
}

function getScriptModel(): string {
  const envModel = process.env.DEMOFLOW_SCRIPT_MODEL;
  if (envModel) return envModel;
  const prefix = isOpenRouter() ? "openai/" : "";
  return `${prefix}gpt-4.1`;
}

/**
 * Generate script using OpenAI (paid, higher quality).
 * Uses response_format json_object with a wrapper schema to avoid
 * the array-at-top-level OpenAI quirk, then unwraps.
 */
async function generateScriptOpenAI(
  url: string,
  description: string,
  siteContext?: SiteContext,
  lastError?: string
): Promise<StepInstruction[]> {
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("No API key set (OPENAI_API_KEY or OPENROUTER_API_KEY)");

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
  const model = getScriptModel();

  // Wrap the system prompt to request JSON object (not array) at top level
  const wrappedSystemPrompt = SYSTEM_PROMPT + `\n\nIMPORTANT: Return a JSON OBJECT with a "steps" key containing the array, like: { "steps": [...] }`;

  const ctxFragment = siteContext ? siteContextPromptFragment(siteContext) : "";
  const retryFragment = lastError
    ? `\n\nPrevious attempt failed: ${lastError}\nFix this mistake — choose different elements or actions.`
    : "";

  const userPrompt = `Target URL: ${url}\n\nFlow description: ${description}${ctxFragment ? "\n\n" + ctxFragment : ""}${retryFragment}\n\nGenerate the browser automation script.`;

  try {
    console.log(`[LLM] Using OpenAI model: ${model}`);
    const response = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: wrappedSystemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 4096,
    });

    // Track usage for cost telemetry
    if (response.usage) {
      trackOpenAICall("current", model, response.usage);
    }

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("Empty response from OpenAI");

    // Unwrap { "steps": [...] }
    const parsed = JSON.parse(content);
    const stepsArray = Array.isArray(parsed) ? parsed : parsed.steps;
    if (!stepsArray || !Array.isArray(stepsArray)) throw new Error("No steps array in response");

    const StepSchema = z.object({
      action: z.enum(["navigate","click","scroll","scrollTo","type","wait","screenshot","hover","select","keyCombo","submit","waitFor","highlight"]),
      url: z.string().url().optional(),
      description: z.string().optional(),
      selector: z.string().optional(),
      text: z.string().optional(),
      pixels: z.number().optional(),
      duration: z.number().optional(),
      label: z.string().optional(),
      waitForType: z.enum(["text","element","elementGone"]).optional(),
      waitForValue: z.string().optional(),
      maxWaitMs: z.number().optional(),
    });
    const ScriptSchema = z.object({ steps: z.array(StepSchema).min(1).max(50) });

    const validation = ScriptSchema.safeParse({ steps: stepsArray });
    if (!validation.success) {
      throw new Error("Generated script failed schema validation");
    }

    const steps = stepsArray.map(validateStep).filter(Boolean) as StepInstruction[];
    if (steps.length === 0) throw new Error("No valid steps generated");

    console.log(`[LLM] OpenAI ${model} generated ${steps.length} steps`);
    return steps;
  } catch (err) {
    console.warn(`[LLM] OpenAI ${model} failed: ${err instanceof Error ? err.message : err}`);
    throw err;
  }
}

/**
 * Generate script using OpenRouter free models (fallback).
 */
async function generateScriptOpenRouter(
  url: string,
  description: string,
  siteContext?: SiteContext,
  lastError?: string
): Promise<StepInstruction[]> {
  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    defaultHeaders: {
      "HTTP-Referer": "https://demoflow.ai",
      "X-Title": "DemoFlow AI",
    },
  });

  const ctxFragment = siteContext ? siteContextPromptFragment(siteContext) : "";
  const retryFragment = lastError
    ? `\n\nPrevious attempt failed: ${lastError}\nFix this mistake — choose different elements or actions.`
    : "";

  const userPrompt = `Target URL: ${url}\n\nFlow description: ${description}${ctxFragment ? "\n\n" + ctxFragment : ""}${retryFragment}\n\nGenerate the browser automation script as a JSON array of steps.`;

  let lastModelError: Error | null = null;
  const model = FALLBACK_MODEL;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      console.log(`[LLM] Fallback model: ${model} (attempt ${attempt + 1})`);
      const response = await client.chat.completions.create(
        {
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.2,
          max_tokens: 4096,
        },
        { timeout: 60000 }
      );

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error("Empty response from LLM");

      const parsed = JSON.parse(content);
      const stepsArray = Array.isArray(parsed) ? parsed : parsed.steps;
      if (!stepsArray || !Array.isArray(stepsArray)) throw new Error("No steps array in response");

      const steps = stepsArray.map(validateStep).filter(Boolean) as StepInstruction[];
      if (steps.length === 0) throw new Error("No valid steps generated");
      console.log(`[LLM] Success with fallback model: ${model}, generated ${steps.length} steps`);
      return steps;
    } catch (err: unknown) {
      lastModelError = err as Error;
      const isRetryable =
        err instanceof Error &&
        /429|503|rate.limit|timeout|ECONNRESET|EPIPE|force.closed|connection|unavailable|overloaded/i.test(
          err.message
        );
      if (isRetryable && attempt < 2) {
        console.log(`[LLM] Fallback attempt ${attempt + 1} failed, retrying in 3s...`);
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      console.log(`[LLM] Fallback model failed: ${lastModelError?.message}`);
      break;
    }
  }

  // Final fallback: return a hardcoded script if LLM completely fails
  console.warn(`[LLM] Fallback model failed, using hardcoded script. Last error: ${lastModelError?.message}`);
  return getFallbackScript(url, description);
}

/**
 * Generate a browser automation script.
 * Prefers OpenAI (paid, higher quality) if OPENAI_API_KEY is set.
 * Falls back to gpt-4.1-mini via OpenRouter otherwise.
 */
export async function generateScript(
  url: string,
  description: string,
  siteContext?: SiteContext,
  lastError?: string
): Promise<StepInstruction[]> {
  if (process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY) {
    try {
      return await generateScriptOpenAI(url, description, siteContext, lastError);
    } catch {
      console.warn(`[LLM] Primary provider failed, falling back to ${FALLBACK_MODEL}`);
    }
  }
  return generateScriptOpenRouter(url, description, siteContext, lastError);
}

/**
 * Fallback script for testing when LLM is unavailable.
 * Generates a simple scroll-based demo.
 */
function getFallbackScript(url: string, description: string): StepInstruction[] {
  // Try to extract a section name from the description for smarter scrolling
  const scrollToMatch = description.match(/scroll\s+(?:to|down\s+(?:to|till|until))\s+(.+?)(?:\s*,|\s*$)/i);
  const scrollTarget = scrollToMatch?.[1]?.trim();

  const steps: StepInstruction[] = [
    { action: "navigate", url },
    { action: "wait", duration: 2000 },
    { action: "screenshot", label: "homepage loaded" },
  ];

  if (scrollTarget) {
    steps.push(
      { action: "scrollTo", description: scrollTarget, label: `Scroll to ${scrollTarget}` },
      { action: "wait", duration: 1500 },
      { action: "screenshot", label: `${scrollTarget} section` },
    );
  } else {
    steps.push(
      { action: "scroll", pixels: 600, label: "Scroll down" },
      { action: "wait", duration: 1500 },
      { action: "screenshot", label: "after scroll" },
      { action: "scroll", pixels: 500, label: "Scroll further" },
      { action: "wait", duration: 1500 },
      { action: "screenshot", label: "after second scroll" },
    );
  }

  return steps;
}

function parseSteps(content: string): StepInstruction[] {
  let jsonStr = content.trim();

  // Strip markdown code fences if present
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    jsonStr = fenceMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed)) throw new Error("Expected array");
    return parsed.map(validateStep).filter(Boolean) as StepInstruction[];
  } catch {
    // Try to find array in text
    const arrayMatch = jsonStr.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      const parsed = JSON.parse(arrayMatch[0]);
      return parsed.map(validateStep).filter(Boolean) as StepInstruction[];
    }
    throw new Error("Could not parse LLM output as JSON array");
  }
}

/**
 * Validate and normalize a step from LLM output.
 * Uses the ACTION_ALIASES map to accept any reasonable action name
 * the LLM might invent (scrollTill, scroll_to, tap, mouseover, etc.)
 */
function validateStep(step: unknown): StepInstruction | null {
  if (!step || typeof step !== "object") return null;
  const s = step as Record<string, unknown>;
  if (!s.action || typeof s.action !== "string") return null;

  const normalized = normalizeAction(s.action);
  if (!normalized) {
    console.warn(`[LLM] Unknown action "${s.action}", dropping step`);
    return null;
  }
  s.action = normalized;

  // Auto-fix: if scroll has a description but no pixels, it's actually scrollTo
  if (normalized === "scroll" && s.description && !s.pixels) {
    s.action = "scrollTo";
  }

  return s as unknown as StepInstruction;
}

// resolveElementWithAI has been superseded by vision-resolver.ts (Phase 1)
