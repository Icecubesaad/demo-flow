import OpenAI from "openai";
import sharp from "sharp";
import type { Page } from "playwright";
import { trackOpenAICall } from "@/lib/cost-tracker";
import { getAccessibilityTree, matchA11yNode } from "@/lib/a11y-tree";

// ─── Types ──────────────────────────────────────────────────────────

export interface VisionResolveResult {
  x: number;          // in original recording-viewport coords
  y: number;
  confidence: number; // 0..1, model self-reported
  reasoning?: string; // short, for logs
}

interface ElementHint {
  idx: number;
  tag: string;
  role: string;
  text: string;
  name: string;
  placeholder: string;
  href: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// ─── Model selection ────────────────────────────────────────────────

function isOpenRouter(): boolean {
  return !process.env.OPENAI_API_KEY && !!process.env.OPENROUTER_API_KEY;
}

function getModelId(): string {
  const envModel = process.env.DEMOFLOW_VISION_MODEL;
  if (envModel) return envModel;
  const prefix = isOpenRouter() ? "openai/" : "";
  return `${prefix}gpt-4.1-mini`;
}

// ─── Prompt templates ───────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a UI element locator. Given a screenshot of a webpage and a list of DOM elements with their bounding boxes, you return the exact pixel coordinates to click for the element described by the user. Always return JSON.`;

function buildUserPrompt(
  description: string,
  screenshotWidth: number,
  screenshotHeight: number,
  hints: ElementHint[],
  previousFailure?: string
): string {
  return `TASK: Find the element matching: "${description}"

SCREENSHOT SIZE: ${screenshotWidth} × ${screenshotHeight} pixels (this is the image you see)

DOM HINTS (interactive elements with bounding boxes in screenshot pixel coordinates):
${JSON.stringify(hints)}

INSTRUCTIONS:
1. Look at the screenshot AND the DOM hints together.
2. Pick the single best matching element.
3. Return the CENTER point of that element in SCREENSHOT coordinates (0-${screenshotWidth} for x, 0-${screenshotHeight} for y).
4. The coordinates must match what you see in the screenshot image.
5. If multiple elements could match, prefer: visible > above-the-fold > styled as a primary action > matches text exactly.
6. If no element matches, set confidence to 0 and pick the closest fallback.
${previousFailure ? `\nPREVIOUS ATTEMPT FAILED: ${previousFailure}\nTry a different element this time.` : ""}

OUTPUT FORMAT (JSON only, no markdown):
{ "x": <number in range 0-${screenshotWidth}>, "y": <number in range 0-${screenshotHeight}>, "confidence": <0..1>, "reasoning": "<one sentence>" }`;
}

// ─── DOM hint extraction ────────────────────────────────────────────

async function getPageElementHints(page: Page): Promise<ElementHint[]> {
  return page.evaluate(() => {
    const results: Array<{
      idx: number; tag: string; role: string; text: string;
      name: string; placeholder: string; href: string; type: string;
      x: number; y: number; w: number; h: number;
    }> = [];
    const selectors =
      'a, button, input, textarea, select, [role="button"], [role="link"], [role="tab"], h1, h2, h3, [onclick]';
    document.querySelectorAll(selectors).forEach((el, idx) => {
      const htmlEl = el as HTMLElement;
      const text = (htmlEl.textContent || "").trim().slice(0, 80);
      const role = htmlEl.getAttribute("role") || "";
      const name =
        htmlEl.getAttribute("aria-label") || htmlEl.getAttribute("name") || "";
      const placeholder = htmlEl.getAttribute("placeholder") || "";
      const href = htmlEl.getAttribute("href") || "";
      const type = htmlEl.getAttribute("type") || "";
      if (!text && !name && !placeholder && !href) return;
      const rect = htmlEl.getBoundingClientRect();
      results.push({
        idx,
        tag: htmlEl.tagName.toLowerCase(),
        role,
        text,
        name,
        placeholder,
        href,
        type,
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      });
    });
    return results.slice(0, 80);
  });
}

// ─── Visibility check for scrollTo ──────────────────────────────────

/**
 * Lightweight DOM-based check: is an element matching `description`
 * currently visible in the viewport? No AI calls — pure DOM query.
 *
 * IMPORTANT: Excludes elements inside <nav>, <header>, and navigation
 * landmarks to avoid matching nav links instead of actual sections.
 */
export async function checkElementVisible(
  page: Page,
  description: string
): Promise<boolean> {
  return page.evaluate((desc: string) => {
    const stripped = desc
      .replace(
        /\s+(section|heading|area|block|part|region|title|banner|container)s?$/i,
        ""
      )
      .trim();
    const descLower = stripped.toLowerCase();
    const descWords = descLower.split(/\s+/).filter((w) => w.length > 1);

    // Helper: is this element inside a navigation/header region?
    function isInsideNav(el: Element): boolean {
      let node: Element | null = el;
      while (node) {
        const tag = node.tagName?.toLowerCase();
        if (tag === "nav" || tag === "header") return true;
        const role = node.getAttribute?.("role")?.toLowerCase();
        if (role === "navigation" || role === "banner") return true;
        node = node.parentElement;
      }
      return false;
    }

    // Check content headings and sections (NOT nav items)
    const selectors = [
      "h1, h2, h3, h4, h5, h6",
      "section[id], section[class], div[id], article",
      '[role="region"], [role="heading"]',
    ];

    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      for (const el of elements) {
        // Skip elements inside navigation regions
        if (isInsideNav(el)) continue;

        const text = (el.textContent || "").trim().toLowerCase();
        const id = (el.id || "").toLowerCase();
        const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();

        if (text.length === 0 && !id && !ariaLabel) continue;
        if (text.length > 500) continue;

        const textMatch =
          text.includes(descLower) ||
          (descLower.length > 3 && text.startsWith(descLower)) ||
          (descWords.length > 1 && descWords.every((w) => text.includes(w)));
        const idMatch =
          id &&
          (id.includes(descLower.replace(/\s+/g, "-")) ||
            id.includes(descLower.replace(/\s+/g, "_")) ||
            id.includes(descLower.replace(/\s+/g, "")));
        const ariaMatch = ariaLabel && ariaLabel.includes(descLower);

        if (textMatch || idMatch || ariaMatch) {
          const rect = el.getBoundingClientRect();
          // Must be in viewport AND have meaningful size (not a tiny nav link)
          if (
            rect.top >= -100 &&
            rect.top < window.innerHeight * 0.85 &&
            rect.width > 0 &&
            rect.height > 20
          ) {
            return true;
          }
        }
      }
    }
    return false;
  }, description);
}

// ─── Verification (Phase 2) ─────────────────────────────────────────

export interface VerifyResult {
  matches: boolean;
  newCoord?: { x: number; y: number }; // present if matches=false and re-resolution succeeded
  reason?: string;
}

/**
 * Verify that the element under cachedCoord still matches the expected description.
 * Cheap DOM check first; falls back to vision re-resolution on mismatch.
 */
export async function verifyCoordinate(
  page: Page,
  expectedDescription: string,
  cachedCoord: { x: number; y: number }
): Promise<VerifyResult> {
  // Kill switch
  if (process.env.DEMOFLOW_VERIFY_DISABLE === "1") {
    return { matches: true };
  }

  // 1. Cheap DOM check — what element is under the cached coordinate?
  const domHit = await page.evaluate((coord) => {
    const el = document.elementFromPoint(coord.x, coord.y);
    if (!el) return null;
    return {
      tag: el.tagName,
      text: (el.textContent || "").trim().slice(0, 200),
      aria: el.getAttribute("aria-label"),
      placeholder: el.getAttribute("placeholder"),
      role: el.getAttribute("role"),
      href: el.getAttribute("href"),
    };
  }, cachedCoord);

  if (domHit) {
    // 2. Fuzzy match against expectedDescription
    const descNorm = normalizeDescription(expectedDescription);
    const candidates = [
      domHit.text,
      domHit.aria,
      domHit.placeholder,
      domHit.href,
    ].filter(Boolean);

    for (const candidate of candidates) {
      if (normalizeString(candidate).includes(descNorm)) {
        return { matches: true };
      }
    }

    // Role/tag broad match
    if (
      descNorm.includes("button") &&
      (domHit.tag === "BUTTON" || domHit.role === "button")
    ) {
      return { matches: true };
    }
    if (
      descNorm.includes("link") &&
      (domHit.tag === "A" || domHit.role === "link")
    ) {
      return { matches: true };
    }
    if (
      (descNorm.includes("input") || descNorm.includes("field")) &&
      (domHit.tag === "INPUT" || domHit.tag === "TEXTAREA" || domHit.role === "textbox")
    ) {
      return { matches: true };
    }
  }

  // 3. Mismatch path — re-resolve with vision
  console.log(
    `[Verify] Coord drift detected for "${expectedDescription}" at (${cachedCoord.x}, ${cachedCoord.y}), DOM hit: ${JSON.stringify(domHit)}`
  );

  const newResult = await resolveElementWithVision(page, expectedDescription, {
    previousFailure: `cached coord landed on ${JSON.stringify(domHit)}`,
  });

  if (newResult) {
    return {
      matches: false,
      newCoord: { x: newResult.x, y: newResult.y },
      reason: `re-resolved to (${newResult.x}, ${newResult.y})`,
    };
  }

  return {
    matches: false,
    reason: "re-resolution failed",
  };
}

function normalizeString(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().trim();
}

function normalizeDescription(desc: string): string {
  // Same stripping logic as executor's stripElementDescription
  const stripped = desc.replace(
    /\s+(button|field|link|input|tab|menu|section|area|element)s?(\s+(button|field|link|input|tab|menu|section|area|element)s?)*$/i,
    ""
  ).trim().toLowerCase();
  return stripped;
}

// ─── Main resolver ──────────────────────────────────────────────────

export async function resolveElementWithVision(
  page: Page,
  description: string,
  opts?: { previousFailure?: string }
): Promise<VisionResolveResult | null> {
  // 0. A11y-tree-first: cheap deterministic match before any vision call.
  // Skipped on retries (when previousFailure is set) so we don't return the
  // same wrong element a second time.
  if (!opts?.previousFailure && process.env.DEMOFLOW_A11Y_DISABLE !== "1") {
    try {
      const nodes = await getAccessibilityTree(page);
      const match = matchA11yNode(description, nodes);
      if (match && match.visible) {
        const x = Math.round(match.bbox.x + match.bbox.width / 2);
        const y = Math.round(match.bbox.y + match.bbox.height / 2);
        console.log(
          `[Resolver] A11y match "${description}" → ${match.role}/"${match.name}" @ (${x}, ${y})`
        );
        return { x, y, confidence: 0.95, reasoning: `a11y match: ${match.role}/${match.name}` };
      }
    } catch (err) {
      console.warn(`[Resolver] A11y tree extraction failed: ${err instanceof Error ? err.message : err}`);
    }
  }

  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.warn("[Vision] No API key set (OPENAI_API_KEY or OPENROUTER_API_KEY), skipping vision resolution");
    return null;
  }

  // 1. Capture viewport screenshot
  const screenshotBuffer = await page.screenshot({
    type: "jpeg",
    quality: 80,
    fullPage: false,
  });

  // 2. Downscale to 1024px wide for cheap tokens
  const image = sharp(screenshotBuffer);
  const metadata = await image.metadata();
  const originalWidth = metadata.width ?? 1920;
  const originalHeight = metadata.height ?? 1080;
  const targetWidth = 1024;
  const scaleFactor = originalWidth / targetWidth;

  const downscaledBuffer = await sharp(screenshotBuffer)
    .resize({ width: targetWidth, fit: "inside" })
    .jpeg({ quality: 75 })
    .toBuffer();

  const base64Image = downscaledBuffer.toString("base64");

  // 3. Get DOM hints with bounding boxes (in original viewport coords)
  const rawHints = await getPageElementHints(page);

  // 4. Scale DOM hints to screenshot space so model, image, and hints all match
  const screenshotWidth = targetWidth;
  const screenshotHeight = Math.round(originalHeight / scaleFactor);
  const scaledHints = rawHints.map((h) => ({
    ...h,
    x: Math.round(h.x / scaleFactor),
    y: Math.round(h.y / scaleFactor),
    w: Math.round(h.w / scaleFactor),
    h: Math.round(h.h / scaleFactor),
  }));

  // 5. Build prompt — everything in screenshot space now
  const userText = buildUserPrompt(
    description,
    screenshotWidth,
    screenshotHeight,
    scaledHints,
    opts?.previousFailure
  );

  const model = getModelId();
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

  // 6. Call OpenAI with retry on parse failure
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const promptText =
        attempt === 1 && opts?.previousFailure
          ? userText
          : attempt === 1
            ? buildUserPrompt(
                description,
                screenshotWidth,
                screenshotHeight,
                scaledHints,
                "Previous response could not be parsed as valid JSON"
              )
            : userText;

      const response = await client.chat.completions.create(
        {
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: [
                { type: "text", text: promptText },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:image/jpeg;base64,${base64Image}`,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          response_format: { type: "json_object" },
          temperature: 0,
          max_tokens: 200,
        },
        { signal: controller.signal }
      );

      clearTimeout(timeout);

      // Track usage for cost telemetry
      if (response.usage) {
        trackOpenAICall("current", model, response.usage);
      }

      const content = response.choices[0]?.message?.content?.trim();
      if (!content) {
        console.warn("[Vision] Empty response from model");
        continue;
      }

      // 7. Parse JSON
      let parsed: { x: number; y: number; confidence: number; reasoning?: string };
      try {
        parsed = JSON.parse(content);
      } catch {
        // Try to extract JSON object from text
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          console.warn(`[Vision] Could not parse response as JSON: ${content.slice(0, 200)}`);
          continue;
        }
        parsed = JSON.parse(jsonMatch[0]);
      }

      let { x, y, confidence } = parsed;
      const { reasoning } = parsed;

      // Always scale up from screenshot space to original viewport space
      console.log(`[Vision] Screenshot-space coords (${x}, ${y}), scaling up by ${scaleFactor.toFixed(2)}×`);
      x = Math.round(x * scaleFactor);
      y = Math.round(y * scaleFactor);
      console.log(`[Vision] Original-space coords: (${x}, ${y})`)

      // 7. Validate bounds
      if (x < 0 || x >= originalWidth || y < 0 || y >= originalHeight) {
        console.warn(
          `[Vision] Coordinates out of bounds: (${x}, ${y}) for viewport ${originalWidth}×${originalHeight}`
        );
        console.warn(`[Vision] Model response: ${content.slice(0, 200)}`);
        continue;
      }

      confidence = Math.max(0, Math.min(1, confidence ?? 0.5));

      console.log(
        `[Vision] resolved "${description}" → (${x}, ${y}) conf=${confidence.toFixed(2)} reason="${reasoning ?? ""}"`
      );

      return { x, y, confidence, reasoning };
    } catch (err: unknown) {
      clearTimeout(timeout);
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("abort") || msg.includes("timeout")) {
        console.warn(`[Vision] Call timed out for "${description}"`);
        return null;
      }
      console.warn(`[Vision] Error for "${description}": ${msg}`);
      continue;
    }
  }

  console.warn(`[Vision] Failed to resolve "${description}" after 2 attempts`);
  return null;
}
