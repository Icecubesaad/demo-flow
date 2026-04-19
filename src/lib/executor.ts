import { chromium, Browser, BrowserContext, Page, Locator } from "playwright";
import { ClickEvent, EventLog, StepInstruction } from "@/remotion/types";
import { resolveElementWithAI } from "@/lib/llm";
import path from "path";
import fs from "fs";

const VIEWPORT = { width: 1920, height: 1080 };
const VIDEOS_DIR = path.join(process.cwd(), "videos");

export interface ExecutionResult {
  videoPath: string;
  eventsPath: string;
  duration: number;
}

/**
 * Extract a simplified list of interactive elements from the page DOM.
 * Returns a compact string representation for the LLM to parse.
 */
async function getPageElements(page: Page): Promise<string> {
  return page.evaluate(() => {
    const elements: Array<{ tag: string; role: string; text: string; name: string; placeholder: string; href: string; type: string }> = [];
    const selectors = 'a, button, input, textarea, select, [role="button"], [role="link"], [role="tab"], h1, h2, h3, [onclick]';
    document.querySelectorAll(selectors).forEach((el) => {
      const htmlEl = el as HTMLElement;
      const tag = htmlEl.tagName.toLowerCase();
      const text = (htmlEl.textContent || '').trim().slice(0, 80);
      const role = htmlEl.getAttribute('role') || '';
      const name = htmlEl.getAttribute('aria-label') || htmlEl.getAttribute('name') || '';
      const placeholder = htmlEl.getAttribute('placeholder') || '';
      const href = htmlEl.getAttribute('href') || '';
      const type = htmlEl.getAttribute('type') || '';
      if (text || name || placeholder || href) {
        elements.push({ tag, role, text, name, placeholder, href, type });
      }
    });
    return JSON.stringify(elements.slice(0, 60));
  });
}

/**
 * Strip trailing generic words from element descriptions.
 * e.g. "email input field" → "email", "Sign in button" → "Sign in"
 */
function stripElementDescription(desc: string): string {
  return desc.replace(/\s+(button|field|link|input|tab|menu|section|area|element)s?(\s+(button|field|link|input|tab|menu|section|area|element)s?)*$/i, "").trim();
}

/**
 * Resolve an element using AI (page elements → LLM → Playwright locator).
 * Falls back to getByRole/getByLabel/getByPlaceholder/getByText if AI fails.
 */
async function resolveElement(
  page: Page,
  description: string
): Promise<Locator | null> {
  const strippedDesc = stripElementDescription(description);

  // 1. Try AI resolution using page elements
  try {
    const elementsJson = await getPageElements(page);
    const locatorJson = await resolveElementWithAI(elementsJson, description);

    if (locatorJson) {
      const loc = JSON.parse(locatorJson);
      let locator: Locator | null = null;

      switch (loc.method) {
        case "getByRole":
          locator = loc.name
            ? page.getByRole(loc.role, { name: loc.name })
            : page.getByRole(loc.role);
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
        if (count > 0) {
          console.log(`[Executor] AI resolved "${description}" → ${locatorJson} (${count} match(es))`);
          return locator.first();
        }
        console.log(`[Executor] AI resolved but found 0 matches for "${description}"`);
      }
    }
  } catch (err) {
    console.log(`[Executor] AI resolution failed for "${description}": ${err instanceof Error ? err.message : err}`);
  }

  // 2. Fallback: for input-like descriptions, try getByLabel first (matches <label> text)
  const isInputLike = /input|field|textbox|email|password|search|username/i.test(description);
  if (isInputLike) {
    try {
      const loc = page.getByLabel(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByLabel("${strippedDesc}") resolved (${count} match(es))`);
        return loc.first();
      }
    } catch {
      // ignore
    }

    try {
      const loc = page.getByPlaceholder(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByPlaceholder("${strippedDesc}") resolved (${count} match(es))`);
        return loc.first();
      }
    } catch {
      // ignore
    }
  }

  // 3. Fallback: try getByRole with stripped description as name
  try {
    const roles = isInputLike
      ? ["textbox", "searchbox"] // for inputs, only try input roles
      : ["button", "link", "textbox", "searchbox", "heading"]; // for buttons/links, try all
    for (const role of roles) {
      const loc = page.getByRole(role as any, { name: strippedDesc });
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByRole(${role}, { name: "${strippedDesc}" }) resolved (${count} match(es))`);
        return loc.first();
      }
    }
  } catch {
    // ignore
  }

  // 4. Fallback: getByLabel (for non-input descriptions that might match labels)
  if (!isInputLike) {
    try {
      const loc = page.getByLabel(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByLabel("${strippedDesc}") resolved (${count} match(es))`);
        return loc.first();
      }
    } catch {
      // ignore
    }
  }

  // 5. Fallback: getByText with exact match
  try {
    for (const text of [description, strippedDesc]) {
      const fallback = page.getByText(text, { exact: true });
      const count = await fallback.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByText(exact) resolved "${text}" (${count} match(es))`);
        return fallback.first();
      }
    }
  } catch {
    // ignore
  }

  // 6. Fallback: getByText with partial match
  try {
    for (const text of [description, strippedDesc]) {
      const fallback = page.getByText(text);
      const count = await fallback.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByText(partial) resolved "${text}" (${count} match(es))`);
        return fallback.first();
      }
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Get the center coordinates of a locator.
 */
async function getLocatorCenter(
  locator: Locator
): Promise<{ x: number; y: number } | null> {
  try {
    const box = await locator.boundingBox({ timeout: 3000 });
    if (!box) return null;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  } catch {
    return null;
  }
}

/**
 * Smoothly move the mouse from current position to target using Playwright's
 * native mouse.move() with steps for realistic, visible cursor movement.
 */
async function smoothMouseMove(
  page: Page,
  targetX: number,
  targetY: number,
  steps = 25
): Promise<void> {
  await page.mouse.move(targetX, targetY, { steps });
}

export async function executeFlow(
  jobId: string,
  steps: StepInstruction[],
  onProgress?: (step: number, total: number) => void
): Promise<ExecutionResult> {
  const jobDir = path.join(VIDEOS_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const videoPath = path.join(jobDir, "raw.webm");
  const eventsPath = path.join(jobDir, "events.json");
  const events: ClickEvent[] = [];

  let browser: Browser | null = null;
  let context: BrowserContext | null = null;

  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      recordVideo: {
        dir: jobDir,
        size: VIEWPORT,
      },
      viewport: VIEWPORT,
    });

    const page = await context.newPage();
    // Set startTime AFTER video recording starts so timestamps align with video
    const startTime = Date.now();
    const totalSteps = steps.length;

    // Cache for pre-resolved locators: description → Locator
    const locatorCache = new Map<string, Locator | null>();

    /**
     * Pre-resolve all upcoming click/type elements on the current page.
     * Called after navigation or page transitions so elements are ready
     * when we need them — no delay during execution.
     */
    async function preResolveUpcomingElements(fromIndex: number): Promise<void> {
      const upcoming = steps.slice(fromIndex).filter(
        (s) => s.action === "click" || s.action === "type"
      );
      for (const step of upcoming) {
        const target = step.description || step.selector;
        if (!target || locatorCache.has(target)) continue;
        console.log(`[Executor] Pre-resolving: ${target}`);
        const locator = await resolveElement(page, target);
        locatorCache.set(target, locator);
      }
    }

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      onProgress?.(i, totalSteps);

      switch (step.action) {
        case "navigate": {
          if (!step.url) break;
          console.log(`[Executor] Navigating to: ${step.url}`);
          await page.goto(step.url, {
            waitUntil: "domcontentloaded",
            timeout: 20000,
          });
          await page.waitForTimeout(1500);
          events.push({
            x: VIEWPORT.width / 2,
            y: VIEWPORT.height / 2,
            timestamp: Date.now() - startTime,
            label: `navigate: ${step.url}`,
          });
          // Pre-resolve all upcoming elements on this new page
          locatorCache.clear();
          await preResolveUpcomingElements(i + 1);
          break;
        }

        case "click": {
          const target = step.description || step.selector;
          if (!target) break;

          console.log(`[Executor] Clicking: ${target}`);
          // Use cached locator if available, otherwise resolve now
          let locator = locatorCache.get(target) ?? await resolveElement(page, target);
          if (!locatorCache.has(target)) locatorCache.set(target, locator);

          if (locator) {
            const center = await getLocatorCenter(locator);
            if (center) {
              // Move cursor to target
              await smoothMouseMove(page, center.x, center.y, 30);
              // Hover briefly so cursor visibly arrives before clicking
              await page.waitForTimeout(300);
              // Record event AFTER hover — this is the "click moment"
              events.push({
                x: center.x,
                y: center.y,
                timestamp: Date.now() - startTime,
                label: step.label || `click: ${target}`,
                type: "click",
              });
            }

            try {
              await locator.click({ timeout: 3000 });
              await page.waitForTimeout(500);
              // Page may have changed after click — clear cache and re-resolve
              locatorCache.clear();
              await preResolveUpcomingElements(i + 1);
            } catch {
              console.warn(`[Executor] Click action failed for: ${target}, skipping`);
            }
          } else {
            console.warn(`[Executor] Could not locate element: ${target}, skipping`);
          }
          break;
        }

        case "scroll": {
          const pixels = step.pixels || 500;
          console.log(`[Executor] Scrolling: ${pixels}px`);
          // Smooth scroll in increments for visible motion
          const scrollSteps = 5;
          const scrollPerStep = pixels / scrollSteps;
          for (let s = 0; s < scrollSteps; s++) {
            await page.mouse.wheel(0, scrollPerStep);
            await page.waitForTimeout(100);
          }
          await page.waitForTimeout(400);

          events.push({
            x: VIEWPORT.width / 2,
            y: VIEWPORT.height / 2,
            timestamp: Date.now() - startTime,
            label: step.label || `scroll: ${pixels}px`,
          });
          break;
        }

        case "type": {
          const target = step.description || step.selector;
          if (!target) break;

          console.log(`[Executor] Typing into: ${target}`);
          // Use cached locator if available
          let locator = locatorCache.get(target) ?? await resolveElement(page, target);
          if (!locatorCache.has(target)) locatorCache.set(target, locator);

          if (locator) {
            const center = await getLocatorCenter(locator);
            if (center) {
              // Move cursor to input field
              await smoothMouseMove(page, center.x, center.y, 30);
              // Hover briefly
              await page.waitForTimeout(200);
              // Click to focus the input
              await page.mouse.click(center.x, center.y);
              await page.waitForTimeout(150);
              // Record event — this is the "click on input" moment
              const typingDuration = step.value ? step.value.length * 30 : 0;
              events.push({
                x: center.x,
                y: center.y,
                timestamp: Date.now() - startTime,
                label: step.label || `type into: ${target}`,
                type: "type",
                typingDuration,
              });
            }

            try {
              await locator.fill("");
              if (step.value) {
                // Estimate typing duration for zoom (value.length * 30ms per char)
                await page.keyboard.type(step.value, { delay: 30 });
              }
              await page.waitForTimeout(300);
            } catch {
              console.warn(`[Executor] Type action failed for: ${target}, skipping`);
            }
          } else {
            console.warn(`[Executor] Could not locate element: ${target}, skipping`);
          }
          break;
        }

        case "wait": {
          const duration = step.duration || 1500;
          await page.waitForTimeout(duration);
          break;
        }

        case "screenshot": {
          events.push({
            x: VIEWPORT.width / 2,
            y: VIEWPORT.height / 2,
            timestamp: Date.now() - startTime,
            label: step.label || "screenshot moment",
          });
          break;
        }
      }
    }

    // Ensure minimum recording time
    const elapsed = Date.now() - startTime;
    if (elapsed < 3000) {
      await page.waitForTimeout(3000 - elapsed);
    }

    // Close context to finalize video recording
    await context.close();
    await browser.close();

    // Rename the video file from Playwright's auto-generated name
    const files = fs.readdirSync(jobDir);
    const webmFile = files.find((f) => f.endsWith(".webm"));
    if (webmFile) {
      const autoPath = path.join(jobDir, webmFile);
      fs.renameSync(autoPath, videoPath);
    }

    const duration = Date.now() - startTime;

    // Write events log
    const eventLog: EventLog = {
      events,
      duration,
      viewport: VIEWPORT,
      url: steps.find((s) => s.action === "navigate")?.url || "",
    };
    fs.writeFileSync(eventsPath, JSON.stringify(eventLog, null, 2));

    return { videoPath, eventsPath, duration };
  } catch (err) {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    throw err;
  }
}
