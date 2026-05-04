import OpenAI from "openai";
import { StepInstruction, StepAction } from "@/remotion/types";
import { trackOpenAICall } from "@/lib/cost-tracker";

// ─── Action alias map ──────────────────────────────────────────────
// LLMs sometimes invent action names. This normalizes ANY reasonable
// alias to our canonical StepAction names so we never drop a step.
const ACTION_ALIASES: Record<string, StepAction> = {
  // Canonical
  navigate: "navigate", click: "click",
  scroll: "scroll", scrollto: "scrollTo", type: "type",
  wait: "wait", screenshot: "screenshot",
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
- DO NOT add click steps unless the user explicitly says "click".

Step types:
1. { "action": "navigate", "url": "https://..." } — always first
2. { "action": "click", "description": "Get Started button", "label": "Click Get Started" }
3. { "action": "scroll", "pixels": 400, "label": "Scroll down" } — BLIND scroll by fixed pixels. Use ONLY for vague scrolling with no named target.
4. { "action": "scrollTo", "description": "New Arrivals section", "label": "Scroll to New Arrivals" } — SMART scroll that keeps scrolling until the named section/element is visible on screen.
5. { "action": "type", "description": "search input field", "value": "query", "label": "Type search" }
6. { "action": "wait", "duration": 2000 }
7. { "action": "screenshot", "label": "page loaded" }

CRITICAL — "scroll" vs "scrollTo":
- Use "scrollTo" whenever the user names a SPECIFIC destination: "scroll to New Arrivals", "scroll down till pricing", "go to the footer"
- Use "scroll" ONLY for vague scrolling: "scroll down a bit", "scroll through the page"
- When in doubt, prefer scrollTo — it uses vision to find the target and won't miss.

Rules:
- Always start with navigate, then wait 2000ms, then screenshot.
- Add wait (800-1500ms) between actions for pacing.
- Add screenshot after key interactions and important sections.
- For click/type/scrollTo, use "description" in plain English. No CSS selectors.
- End with a screenshot step.
- Output ONLY the JSON array. No markdown fences. No explanation.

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
]

Example — "scroll through hero, scroll to Features, scroll to How it Works":
[
  { "action": "navigate", "url": "https://example.com" },
  { "action": "wait", "duration": 2000 },
  { "action": "screenshot", "label": "homepage loaded" },
  { "action": "scroll", "pixels": 600, "label": "Scroll through hero" },
  { "action": "wait", "duration": 1000 },
  { "action": "scrollTo", "description": "Features", "label": "Scroll to Features" },
  { "action": "wait", "duration": 1000 },
  { "action": "screenshot", "label": "Features section" },
  { "action": "scrollTo", "description": "How it Works", "label": "Scroll to How it Works" },
  { "action": "wait", "duration": 1000 },
  { "action": "screenshot", "label": "How it Works section" }
]`;

// Model fallback chain — try each free model in order (OpenRouter)
const FREE_MODELS = [
  "openai/gpt-oss-120b:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "nvidia/nemotron-3-super-120b-a12b:free",
  "qwen/qwen3-coder-480b-a35b:free",
];

// Paid model selection by tier
const MODEL_TIER = process.env.DEMOFLOW_MODEL_TIER ?? "mini";

function isOpenRouter(): boolean {
  return !process.env.OPENAI_API_KEY && !!process.env.OPENROUTER_API_KEY;
}

function getScriptModel(): string {
  const prefix = isOpenRouter() ? "openai/" : "";
  switch (MODEL_TIER) {
    case "full": return `${prefix}gpt-4.1`;
    case "sonnet": throw new Error("sonnet tier not implemented yet");
    case "mini": default: return `${prefix}gpt-4.1-mini`;
  }
}

/**
 * Generate script using OpenAI (paid, higher quality).
 * Uses response_format json_object with a wrapper schema to avoid
 * the array-at-top-level OpenAI quirk, then unwraps.
 */
async function generateScriptOpenAI(
  url: string,
  description: string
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

  const userPrompt = `Target URL: ${url}\n\nFlow description: ${description}\n\nGenerate the browser automation script.`;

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
  description: string
): Promise<StepInstruction[]> {
  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    defaultHeaders: {
      "HTTP-Referer": "https://demoflow.ai",
      "X-Title": "DemoFlow AI",
    },
  });

  const userPrompt = `Target URL: ${url}\n\nFlow description: ${description}\n\nGenerate the browser automation script as a JSON array of steps.`;

  let lastError: Error | null = null;

  // Try each model in the fallback chain
  for (const model of FREE_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        console.log(`[LLM] Trying model: ${model} (attempt ${attempt + 1})`);
        const response = await client.chat.completions.create(
          {
            model,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.3,
            max_tokens: 4096,
          },
          { timeout: 60000 }
        );

        const content = response.choices[0]?.message?.content;
        if (!content) throw new Error("Empty response from LLM");

        const steps = parseSteps(content);
        if (steps.length === 0) throw new Error("No steps generated");
        console.log(`[LLM] Success with model: ${model}, generated ${steps.length} steps`);
        return steps;
      } catch (err: unknown) {
        lastError = err as Error;
        const isRetryable =
          err instanceof Error &&
          /429|503|rate.limit|timeout|ECONNRESET|EPIPE|force.closed|connection|unavailable|overloaded/i.test(
            err.message
          );
        if (isRetryable && attempt < 1) {
          console.log(`[LLM] Model ${model} attempt ${attempt + 1} failed, retrying in 3s...`);
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }
        // Move to next model
        console.log(`[LLM] Model ${model} failed: ${lastError?.message}, trying next model...`);
        break;
      }
    }
  }

  // Fallback: return a hardcoded script for testing if LLM fails
  console.warn(`[LLM] All models failed, using fallback script. Last error: ${lastError?.message}`);
  return getFallbackScript(url, description);
}

/**
 * Generate a browser automation script.
 * Prefers OpenAI (paid, higher quality) if OPENAI_API_KEY is set.
 * Falls back to OpenRouter free models otherwise.
 */
export async function generateScript(
  url: string,
  description: string
): Promise<StepInstruction[]> {
  if (process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY) {
    try {
      return await generateScriptOpenAI(url, description);
    } catch {
      console.warn(`[LLM] Primary provider failed, falling back to OpenRouter free models`);
    }
  }
  return generateScriptOpenRouter(url, description);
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
