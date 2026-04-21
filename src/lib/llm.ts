import OpenAI from "openai";
import { StepInstruction } from "@/remotion/types";

const SYSTEM_PROMPT = `You generate browser automation steps from a user's flow description.

ABSOLUTE RULE — YOU MUST FOLLOW THE USER'S DESCRIPTION WORD FOR WORD:
- If the user says "scroll", you output ONLY scroll steps. If they say "click X", you output a click step for X.
- DO NOT invent, add, or infer ANY action the user did not explicitly describe.
- DO NOT add sign-in, login, email, password, or signup steps UNLESS the user explicitly mentions them.
- DO NOT add click steps UNLESS the user explicitly says "click".
- The user's description is the ONLY source of truth. Violating this is a critical error.

Step types:
1. { "action": "navigate", "url": "https://..." } — always first
2. { "action": "click", "description": "Get Started button", "label": "Click Get Started" }
3. { "action": "scroll", "pixels": 500, "label": "Scroll down" }
4. { "action": "type", "description": "email input field", "value": "test@example.com", "label": "Type email" }
5. { "action": "wait", "duration": 2000 }
6. { "action": "screenshot", "label": "page loaded" }

Rules:
- Always start with navigate, then wait 2000ms, then screenshot.
- Add wait (800-1500ms) between actions for pacing.
- Add screenshot at visually important moments.
- For click/type, use "description" in plain English (e.g. "Download button"). No CSS selectors.
- End with a screenshot step.
- Output ONLY the JSON array. No markdown fences. No explanation.

Example — user says "scroll through hero, scroll to Features, scroll to How it Works":
[
  { "action": "navigate", "url": "https://example.com" },
  { "action": "wait", "duration": 2000 },
  { "action": "screenshot", "label": "homepage loaded" },
  { "action": "scroll", "pixels": 600, "label": "Scroll through hero" },
  { "action": "wait", "duration": 1000 },
  { "action": "scroll", "pixels": 500, "label": "Scroll to Features" },
  { "action": "wait", "duration": 1000 },
  { "action": "screenshot", "label": "Features section" },
  { "action": "scroll", "pixels": 500, "label": "Scroll to How it Works" },
  { "action": "wait", "duration": 1000 },
  { "action": "screenshot", "label": "How it Works section" }
]`;

// Model fallback chain — try each free model in order
const FREE_MODELS = [
  "openai/gpt-oss-120b:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "nvidia/nemotron-3-super-120b-a12b:free",
  "qwen/qwen3-coder-480b-a35b:free",
];

export async function generateScript(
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
 * Fallback script for testing when LLM is unavailable.
 * Generates a simple scroll-based demo.
 */
function getFallbackScript(url: string, description: string): StepInstruction[] {
  return [
    { action: "navigate", url },
    { action: "wait", duration: 2000 },
    { action: "screenshot", label: "homepage loaded" },
    { action: "scroll", pixels: 600, label: "Scroll down" },
    { action: "wait", duration: 1500 },
    { action: "screenshot", label: "after scroll" },
    { action: "scroll", pixels: 500, label: "Scroll further" },
    { action: "wait", duration: 1500 },
    { action: "screenshot", label: "after second scroll" },
    { action: "scroll", pixels: 500, label: "Scroll to bottom" },
    { action: "wait", duration: 1500 },
    { action: "screenshot", label: "bottom of page" },
  ];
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

function validateStep(step: unknown): StepInstruction | null {
  if (!step || typeof step !== "object") return null;
  const s = step as Record<string, unknown>;
  const validActions = ["navigate", "click", "scroll", "type", "wait", "screenshot"];
  if (!s.action || !validActions.includes(s.action as string)) return null;
  return s as unknown as StepInstruction;
}

/**
 * Resolve a semantic element description to a Playwright locator using
 * the page's accessibility tree and a fast LLM call.
 * Returns a Playwright locator string like: getByRole("button", { name: "Get Started" })
 * or null if resolution fails.
 */
export async function resolveElementWithAI(
  pageElements: string,
  elementDescription: string
): Promise<string | null> {
  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    defaultHeaders: {
      "HTTP-Referer": "https://demoflow.ai",
      "X-Title": "DemoFlow AI",
    },
  });

  const prompt = `Find the element matching: "${elementDescription}"

Available elements:
${pageElements.slice(0, 4000)}

Return ONE JSON object. No explanation. No reasoning. Just the JSON.
Examples:
{"method":"getByRole","role":"button","name":"Sign in"}
{"method":"getByText","text":"Download Free"}
{"method":"getByPlaceholder","placeholder":"Email"}
{"method":"css","selector":"input[type=\"email\"]"}

Match the element text/name exactly as it appears in the list above. Do NOT add words like "button" or "field" to the name/text — use the exact text from the list.`;

  for (const model of FREE_MODELS) {
    try {
      const response = await client.chat.completions.create(
        {
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0,
          max_tokens: 200,
        },
        { timeout: 8000 }
      );

      const content = response.choices[0]?.message?.content?.trim();
      if (!content) continue;

      // Parse the JSON response — AI may include reasoning text, extract just the JSON
      const jsonMatch = content.match(/\{[^{}]*\}/);
      if (!jsonMatch) continue;

      const locator = JSON.parse(jsonMatch[0]);
      if (locator.method) return JSON.stringify(locator);
    } catch (err: unknown) {
      // Skip immediately on rate limit — don't waste time on 429s
      const msg = err instanceof Error ? err.message : String(err);
      if (/429|rate.limit/i.test(msg)) {
        console.log(`[LLM] Element resolution: ${model} rate-limited, skipping`);
        continue;
      }
      continue;
    }
  }

  return null;
}
