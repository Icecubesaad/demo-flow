/**
 * Standalone pipeline test script.
 * Run: npx tsx test-pipeline.ts
 * 
 * Tests the full pipeline: LLM → Executor → checks if elements resolve correctly.
 */
import { chromium } from "playwright";
import OpenAI from "openai";

const URL = "https://openllm-studio.vercel.app";
const DESCRIPTION = "Click on sign in then click on join your team button, add email and password and then click sign up and then click on download for windows";
const MODEL = "nvidia/nemotron-3-super-120b-a12b:free";

async function main() {
  console.log("=== DemoFlow Pipeline Test ===\n");

  // Step 1: Generate script via LLM
  console.log("[1] Generating script via LLM...");
  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    defaultHeaders: {
      "HTTP-Referer": "https://demoflow.ai",
      "X-Title": "DemoFlow AI",
    },
  });

  const systemPrompt = `You generate browser automation steps from a user's flow description.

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
- Output ONLY the JSON array. No markdown fences. No explanation.`;

  let steps: any[] = [];
  try {
    const response = await client.chat.completions.create(
      {
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Target URL: ${URL}\n\nFlow description: ${DESCRIPTION}\n\nGenerate the browser automation script as a JSON array of steps.` },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      },
      { timeout: 60000 }
    );

    const content = response.choices[0]?.message?.content?.trim() || "";
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      steps = JSON.parse(jsonMatch[0]);
    }
    console.log(`[1] Generated ${steps.length} steps:`);
    steps.forEach((s: any, i: number) => console.log(`    ${i + 1}. ${s.action}${s.description ? ` → "${s.description}"` : ""}${s.pixels ? ` (${s.pixels}px)` : ""}${s.value ? ` value="${s.value}"` : ""}`));
  } catch (err: any) {
    console.error("[1] LLM failed:", err.message);
    process.exit(1);
  }

  // Step 2: Launch browser and test element resolution
  console.log("\n[2] Launching browser and testing element resolution...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.waitForTimeout(2000);
  console.log(`[2] Page loaded: ${URL}`);

  // Extract page elements
  console.log("\n[3] Extracting page elements...");
  const elements = await page.evaluate(() => {
    const result: any[] = [];
    const selectors = 'a, button, input, textarea, select, [role="button"], [role="link"], [role="tab"], h1, h2, h3, [onclick], label';
    document.querySelectorAll(selectors).forEach((el) => {
      const htmlEl = el as HTMLElement;
      const tag = htmlEl.tagName.toLowerCase();
      const text = (htmlEl.textContent || '').trim().slice(0, 80);
      const role = htmlEl.getAttribute('role') || '';
      const ariaLabel = htmlEl.getAttribute('aria-label') || '';
      const name = htmlEl.getAttribute('name') || '';
      const placeholder = htmlEl.getAttribute('placeholder') || '';
      const href = htmlEl.getAttribute('href') || '';
      const type = htmlEl.getAttribute('type') || '';
      const id = htmlEl.getAttribute('id') || '';
      if (text || ariaLabel || placeholder || name) {
        result.push({ tag, role, text: text.slice(0, 60), ariaLabel, name, placeholder, href, type, id });
      }
    });
    return result;
  });
  console.log(`[3] Found ${elements.length} interactive elements:`);
  elements.slice(0, 30).forEach((el: any) => {
    console.log(`    <${el.tag}> text="${el.text}"${el.role ? ` role="${el.role}"` : ""}${el.ariaLabel ? ` aria-label="${el.ariaLabel}"` : ""}${el.name ? ` name="${el.name}"` : ""}${el.placeholder ? ` placeholder="${el.placeholder}"` : ""}${el.type ? ` type="${el.type}"` : ""}${el.href ? ` href="${el.href}"` : ""}`);
  });

  // Test AI resolution for each click/type step
  console.log("\n[4] Testing AI element resolution for each target...");
  const clickTypeSteps = steps.filter((s: any) => s.action === "click" || s.action === "type");

  for (const step of clickTypeSteps) {
    const desc = step.description;
    if (!desc) continue;
    console.log(`\n  Target: "${desc}"`);

    // Try AI resolution
    try {
      const resolvePrompt = `Given this list of interactive elements from a web page, find the element matching this description: "${desc}"

Page elements (JSON array):
${JSON.stringify(elements.slice(0, 60)).slice(0, 4000)}

Return ONLY a JSON object with the Playwright locator strategy. Use one of:
- { "method": "getByRole", "role": "button", "name": "Get Started" }
- { "method": "getByText", "text": "Sign In" }
- { "method": "getByPlaceholder", "placeholder": "Enter email" }
- { "method": "getByLabel", "label": "Email" }
- { "method": "css", "selector": "input[type='email']" }

Pick the most specific and reliable locator. Output ONLY the JSON, nothing else.`;

      const resolveResp = await client.chat.completions.create(
        {
          model: MODEL,
          messages: [{ role: "user", content: resolvePrompt }],
          temperature: 0,
          max_tokens: 200,
        },
        { timeout: 15000 }
      );

      const resolveContent = resolveResp.choices[0]?.message?.content?.trim() || "";
      console.log(`    AI raw response: ${resolveContent}`);

      const jsonMatch = resolveContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const loc = JSON.parse(jsonMatch[0]);
        console.log(`    AI resolved: method=${loc.method}, ${JSON.stringify(loc)}`);

        // Test the locator
        let locator: any = null;
        switch (loc.method) {
          case "getByRole":
            locator = loc.name ? page.getByRole(loc.role, { name: loc.name }) : page.getByRole(loc.role);
            break;
          case "getByText":
            locator = page.getByText(loc.text);
            break;
          case "getByPlaceholder":
            locator = page.getByPlaceholder(loc.placeholder);
            break;
          case "getByLabel":
            locator = page.getByLabel(loc.label);
            break;
          case "css":
            locator = page.locator(loc.selector);
            break;
        }

        if (locator) {
          const count = await locator.count();
          console.log(`    Locator count: ${count}`);
          if (count > 0) {
            const box = await locator.first().boundingBox();
            console.log(`    ✅ FOUND at (${box?.x}, ${box?.y}) size ${box?.width}x${box?.height}`);
          } else {
            console.log(`    ❌ NOT FOUND with this locator`);
          }
        }
      }
    } catch (err: any) {
      console.log(`    AI resolution error: ${err.message}`);
    }

    // Also try getByRole with stripped description
    const strippedDesc = desc.replace(/\s+(button|field|link|input|tab|menu|section|area|element)s?$/i, "").trim();
    console.log(`    Stripped description: "${strippedDesc}"`);
    for (const role of ["button", "link", "textbox"]) {
      try {
        const loc = page.getByRole(role as any, { name: strippedDesc });
        const count = await loc.count();
        if (count > 0) {
          const box = await loc.first().boundingBox();
          console.log(`    ✅ getByRole(${role}, { name: "${strippedDesc}" }): ${count} match(es) at (${box?.x}, ${box?.y})`);
          break;
        }
      } catch {}
    }

    // Try getByText with stripped description
    try {
      const fallback = page.getByText(strippedDesc);
      const count = await fallback.count();
      if (count > 0) {
        const box = await fallback.first().boundingBox();
        console.log(`    ✅ getByText("${strippedDesc}"): ${count} match(es) at (${box?.x}, ${box?.y})`);
      } else {
        console.log(`    ❌ getByText("${strippedDesc}"): 0 matches`);
      }
    } catch {
      console.log(`    getByText error`);
    }
  }

  await context.close();
  await browser.close();
  console.log("\n=== Test complete ===");
}

main().catch(console.error);
