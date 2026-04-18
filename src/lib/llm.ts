import OpenAI from "openai";
import { StepInstruction } from "@/remotion/types";

const SYSTEM_PROMPT = `You are an expert browser automation script generator. You convert natural language flow descriptions into structured JSON instruction arrays for Playwright browser automation.

You must output a JSON array of step objects. Each step MUST be one of:
1. { "action": "navigate", "url": "https://..." } — Navigate to a URL
2. { "action": "click", "selector": "button.signup", "label": "Click Sign Up" } — Click an element using a CSS selector
3. { "action": "scroll", "pixels": 500, "label": "Scroll down" } — Scroll down by N pixels
4. { "action": "type", "selector": "input[name='email']", "value": "test@example.com", "label": "Type email" } — Type text into an input field
5. { "action": "wait", "duration": 2000 } — Pause for N milliseconds (for dramatic effect / page loading)
6. { "action": "screenshot", "label": "dashboard loaded" } — Mark a key moment for zoom emphasis in the final video

IMPORTANT RULES:
- Follow the EXACT flow description provided by the user — do not infer additional steps or change the flow
- Always start with a "navigate" step to the target URL
- Add a "wait" step (1500-2500ms) after navigation to let the page load
- Add "wait" steps (800-1500ms) between actions for realistic pacing
- Add "screenshot" steps at visually important moments (page loaded, section scrolled to, button clicked, etc.)
- For clicking, use the "click" action with a CSS selector. Use generic selectors: "a", "button", "nav a", "h2", "section", etc.
- For scrolling, use "scroll" with a pixel value. Typical values: 300-800px per scroll.
- For typing, use the "type" action with "selector" and "value" fields
- Use generic CSS selectors that are likely to work on most websites (a, button, h1, h2, nav, section, etc.)
- If the user says "click on X", generate a click step with a generic selector for that element type
- If the user says "scroll to X", generate a scroll step
- End with a "screenshot" step to capture the final state
- Total duration should feel natural — not too fast, not too slow
- Output ONLY the JSON array, no markdown fences, no explanation

Example output:
[
  { "action": "navigate", "url": "https://example.com" },
  { "action": "wait", "duration": 2000 },
  { "action": "screenshot", "label": "homepage loaded" },
  { "action": "scroll", "pixels": 600, "label": "Scroll to features" },
  { "action": "wait", "duration": 1000 },
  { "action": "click", "selector": "a[href='#features']", "label": "Click Features link" },
  { "action": "wait", "duration": 1500 },
  { "action": "screenshot", "label": "features section" },
  { "action": "scroll", "pixels": 500, "label": "Scroll to pricing" },
  { "action": "wait", "duration": 1000 },
  { "action": "click", "selector": "button:has-text('Get Started')", "label": "Click Get Started" },
  { "action": "wait", "duration": 2000 },
  { "action": "screenshot", "label": "signup page" }
]`;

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

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await client.chat.completions.create(
        {
          model: "openai/gpt-oss-120b:free",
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
      return steps;
    } catch (err: unknown) {
      lastError = err as Error;
      const isRetryable =
        err instanceof Error &&
        /429|rate.limit|timeout|ECONNRESET|EPIPE|force closed|connection|unavailable/i.test(
          err.message
        );
      if (isRetryable && attempt < 2) {
        const delay = Math.pow(2, attempt) * 3000;
        console.log(`LLM attempt ${attempt + 1} failed, retrying in ${delay}ms...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
    }
  }

  // Fallback: return a hardcoded script for testing if LLM fails
  console.warn(`LLM failed after 3 attempts, using fallback script. Error: ${lastError?.message}`);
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
