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
 * Resolve an element using AI + fallback locators.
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

  // 2. Fallback: for input-like descriptions, try getByLabel first
  const isInputLike = /input|field|textbox|email|password|search|username/i.test(description);
  if (isInputLike) {
    try {
      const loc = page.getByLabel(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByLabel("${strippedDesc}") resolved (${count} match(es))`);
        return loc.first();
      }
    } catch {}

    try {
      const loc = page.getByPlaceholder(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByPlaceholder("${strippedDesc}") resolved (${count} match(es))`);
        return loc.first();
      }
    } catch {}
  }

  // 3. Fallback: try getByRole with stripped description as name
  try {
    const roles = isInputLike
      ? ["textbox", "searchbox"]
      : ["button", "link", "textbox", "searchbox", "heading"];
    for (const role of roles) {
      const loc = page.getByRole(role as any, { name: strippedDesc });
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByRole(${role}, { name: "${strippedDesc}" }) resolved (${count} match(es))`);
        return loc.first();
      }
    }
  } catch {}

  // 4. Fallback: getByLabel (for non-input descriptions)
  if (!isInputLike) {
    try {
      const loc = page.getByLabel(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByLabel("${strippedDesc}") resolved (${count} match(es))`);
        return loc.first();
      }
    } catch {}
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
  } catch {}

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
  } catch {}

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

// ─── Pre-computed cursor path ────────────────────────────────────
// Each waypoint in the cursor's journey across the page.
interface CursorWaypoint {
  x: number;
  y: number;
  timestamp: number; // ms from start of recording
  label?: string;
  type?: "click" | "type" | "navigate" | "scroll" | "screenshot";
  typingDuration?: number;
}

// ─── Scout pass ──────────────────────────────────────────────────
// Walks the flow WITHOUT recording. Resolves all elements, records
// their positions, and builds the full cursor waypoint timeline.
async function scoutPass(
  steps: StepInstruction[],
  onProgress?: (step: number, total: number) => void
): Promise<CursorWaypoint[]> {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();

  const waypoints: CursorWaypoint[] = [];
  const startTime = Date.now();
  let currentX = VIEWPORT.width / 2;
  let currentY = VIEWPORT.height / 2;

  // Cache for resolved locators per page
  const locatorCache = new Map<string, Locator | null>();

  async function preResolve(fromIndex: number): Promise<void> {
    const upcoming = steps.slice(fromIndex).filter(
      (s) => s.action === "click" || s.action === "type"
    );
    for (const step of upcoming) {
      const target = step.description || step.selector;
      if (!target || locatorCache.has(target)) continue;
      console.log(`[Scout] Pre-resolving: ${target}`);
      const locator = await resolveElement(page, target);
      locatorCache.set(target, locator);
    }
  }

  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      onProgress?.(i, steps.length);

      switch (step.action) {
        case "navigate": {
          if (!step.url) break;
          console.log(`[Scout] Step ${i+1}/${steps.length}: navigate → ${step.url}`);
          try {
            await page.goto(step.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          } catch {
            console.log(`[Scout] Navigation timeout, retrying...`);
            await page.goto(step.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          }
          await page.waitForTimeout(1500);
          currentX = VIEWPORT.width / 2;
          currentY = VIEWPORT.height / 2;
          waypoints.push({
            x: currentX, y: currentY,
            timestamp: Date.now() - startTime,
            label: `navigate: ${step.url}`,
            type: "navigate",
          });
          locatorCache.clear();
          await preResolve(i + 1);
          break;
        }

        case "click": {
          const target = step.description || step.selector;
          if (!target) break;
          console.log(`[Scout] Step ${i+1}/${steps.length}: click → ${target}`);
          let locator = locatorCache.get(target) ?? await resolveElement(page, target);
          if (!locatorCache.has(target)) locatorCache.set(target, locator);

          if (locator) {
            const center = await getLocatorCenter(locator);
            if (center) {
              waypoints.push({
                x: center.x, y: center.y,
                timestamp: Date.now() - startTime,
                label: step.label || `click: ${target}`,
                type: "click",
              });
              currentX = center.x;
              currentY = center.y;
            }

            // Actually click to advance the page state
            try {
              const urlBefore = page.url();
              await locator.click({ timeout: 3000 });
              await page.waitForTimeout(500);
              // Only clear cache + re-resolve if the page actually navigated
              const urlAfter = page.url();
              if (urlBefore !== urlAfter) {
                console.log(`[Scout] Page navigated: ${urlBefore} → ${urlAfter}`);
                locatorCache.clear();
                await preResolve(i + 1);
              }
            } catch {
              console.warn(`[Scout] Click failed for: ${target}`);
            }
          } else {
            console.warn(`[Scout] Could not locate: ${target}`);
          }
          break;
        }

        case "scroll": {
          const pixels = step.pixels || 500;
          console.log(`[Scout] Scrolling: ${pixels}px`);
          const scrollSteps = 5;
          const scrollPerStep = pixels / scrollSteps;
          for (let s = 0; s < scrollSteps; s++) {
            await page.mouse.wheel(0, scrollPerStep);
            await page.waitForTimeout(100);
          }
          await page.waitForTimeout(400);
          waypoints.push({
            x: VIEWPORT.width / 2, y: VIEWPORT.height / 2,
            timestamp: Date.now() - startTime,
            label: step.label || `scroll: ${pixels}px`,
            type: "scroll",
          });
          break;
        }

        case "type": {
          const target = step.description || step.selector;
          if (!target) break;
          console.log(`[Scout] Step ${i+1}/${steps.length}: type → ${target}`);
          let locator = locatorCache.get(target) ?? await resolveElement(page, target);
          if (!locatorCache.has(target)) locatorCache.set(target, locator);

          if (locator) {
            const center = await getLocatorCenter(locator);
            if (center) {
              const typingDuration = step.value ? step.value.length * 50 : 0;
              waypoints.push({
                x: center.x, y: center.y,
                timestamp: Date.now() - startTime,
                label: step.label || `type into: ${target}`,
                type: "type",
                typingDuration,
              });
              currentX = center.x;
              currentY = center.y;
            }

            // Actually type to advance the page state
            try {
              await locator.click({ timeout: 3000 });
              await locator.fill("");
              if (step.value) {
                await page.keyboard.type(step.value, { delay: 50 });
              }
              await page.waitForTimeout(300);
            } catch {
              console.warn(`[Scout] Type failed for: ${target}`);
            }
          } else {
            console.warn(`[Scout] Could not locate: ${target}`);
          }
          break;
        }

        case "wait": {
          await page.waitForTimeout(step.duration || 1500);
          break;
        }

        case "screenshot": {
          waypoints.push({
            x: currentX, y: currentY,
            timestamp: Date.now() - startTime,
            label: step.label || "screenshot moment",
            type: "screenshot",
          });
          break;
        }
      }
    }
  } finally {
    await context.close();
    await browser.close();
  }

  return waypoints;
}

// ─── Recording pass ──────────────────────────────────────────────
// Replays the flow WITH video recording. No LLM calls, no element
// resolution — just fast, deterministic execution using pre-computed
// positions. CSS hover/focus effects are suppressed so the Remotion
// cursor overlay is the sole source of cursor animation.
// Returns re-timestamped waypoints that match the recording timeline.
async function recordingPass(
  steps: StepInstruction[],
  waypoints: CursorWaypoint[],
  jobDir: string
): Promise<{ videoPath: string; duration: number; retimedWaypoints: CursorWaypoint[] }> {
  const videoPath = path.join(jobDir, "raw.webm");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    recordVideo: { dir: jobDir, size: VIEWPORT },
    viewport: VIEWPORT,
  });
  const page = await context.newPage();

  // Inject CSS to suppress hover/focus visual effects
  // so the Remotion cursor overlay is the sole cursor
  await page.addInitScript(() => {
    const style = document.createElement('style');
    style.textContent = `
      *:hover { transition: none !important; }
      *:focus { outline: none !important; box-shadow: none !important; }
      *:active { transform: none !important; }
      * { cursor: none !important; }
    `;
    document.head.appendChild(style);
  });

  const startTime = Date.now();
  let waypointIdx = 0;
  const retimedWaypoints: CursorWaypoint[] = [];

  // Helper: consume next waypoint and re-timestamp it to recording timeline
  function consumeWaypoint(): CursorWaypoint | undefined {
    if (waypointIdx < waypoints.length) {
      const wp = waypoints[waypointIdx++];
      // Re-timestamp to the recording pass timeline
      const retimed: CursorWaypoint = {
        ...wp,
        timestamp: Date.now() - startTime,
      };
      retimedWaypoints.push(retimed);
      return wp; // return original (with positions) for coordinate use
    }
    return undefined;
  }

  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      switch (step.action) {
        case "navigate": {
          if (!step.url) break;
          await page.goto(step.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          try {
            await page.waitForLoadState("networkidle", { timeout: 10000 });
          } catch {
            // networkidle can timeout on pages with persistent connections
          }
          await page.waitForTimeout(1000);
          consumeWaypoint();
          break;
        }

        case "click": {
          const target = step.description || step.selector;
          if (!target) break;
          const wp = consumeWaypoint();
          if (wp) {
            // Move cursor to target position
            await page.mouse.move(wp.x, wp.y, { steps: 20 });
            await page.waitForTimeout(200);
            // Click at the pre-computed position
            const urlBefore = page.url();
            await page.mouse.click(wp.x, wp.y);
            // If page navigated, wait for it to fully load
            const urlAfter = page.url();
            if (urlBefore !== urlAfter) {
              console.log(`[Recording] Page navigated after click, waiting for load...`);
              try {
                await page.waitForLoadState("networkidle", { timeout: 10000 });
              } catch {
                // networkidle can timeout on pages with persistent connections
                await page.waitForLoadState("domcontentloaded", { timeout: 5000 });
              }
              await page.waitForTimeout(500);
            } else {
              await page.waitForTimeout(500);
            }
            // 1s pause after click action completes
            await page.waitForTimeout(1000);
          } else {
            console.warn(`[Recording] No waypoint for click: ${target}, skipping`);
          }
          break;
        }

        case "scroll": {
          const pixels = step.pixels || 500;
          const scrollSteps = 5;
          const scrollPerStep = pixels / scrollSteps;
          for (let s = 0; s < scrollSteps; s++) {
            await page.mouse.wheel(0, scrollPerStep);
            await page.waitForTimeout(100);
          }
          await page.waitForTimeout(400);
          consumeWaypoint();
          break;
        }

        case "type": {
          const target = step.description || step.selector;
          if (!target) break;
          const wp = consumeWaypoint();
          if (wp) {
            // Move cursor to input position
            await page.mouse.move(wp.x, wp.y, { steps: 20 });
            await page.waitForTimeout(150);
            // Click to focus the input
            await page.mouse.click(wp.x, wp.y);
            await page.waitForTimeout(100);
            // Clear and type using keyboard (no locator needed)
            await page.keyboard.press("Control+a");
            await page.keyboard.press("Backspace");
            if (step.value) {
              await page.keyboard.type(step.value, { delay: 50 });
            }
          }
          await page.waitForTimeout(300);
          // 1s pause after type action completes
          await page.waitForTimeout(1000);
          break;
        }

        case "wait": {
          await page.waitForTimeout(step.duration || 1500);
          break;
        }

        case "screenshot": {
          consumeWaypoint();
          break;
        }
      }
    }

    // Ensure minimum recording time
    const elapsed = Date.now() - startTime;
    if (elapsed < 3000) {
      await page.waitForTimeout(3000 - elapsed);
    }

    await context.close();
    await browser.close();

    // Rename the video file
    const files = fs.readdirSync(jobDir);
    const webmFile = files.find((f) => f.endsWith(".webm"));
    if (webmFile) {
      fs.renameSync(path.join(jobDir, webmFile), videoPath);
    }

    return { videoPath, duration: Date.now() - startTime, retimedWaypoints };
  } catch (err) {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    throw err;
  }
}

// ─── Main entry point ─────────────────────────────────────────────
export async function executeFlow(
  jobId: string,
  steps: StepInstruction[],
  onProgress?: (step: number, total: number) => void
): Promise<ExecutionResult> {
  const jobDir = path.join(VIDEOS_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const videoPath = path.join(jobDir, "raw.webm");
  const eventsPath = path.join(jobDir, "events.json");

  // Pass 1: Scout — resolve all elements, build cursor path
  console.log(`[Executor] === Scout pass ===`);
  const scoutPromise = scoutPass(steps, onProgress);
  const scoutTimeout = new Promise<CursorWaypoint[]>((_, reject) =>
    setTimeout(() => reject(new Error("Scout pass timed out after 120s")), 120000)
  );
  const waypoints = await Promise.race([scoutPromise, scoutTimeout]);
  console.log(`[Executor] Scout complete: ${waypoints.length} waypoints`);

  // Pass 2: Recording — fast replay with video capture
  console.log(`[Executor] === Recording pass ===`);
  const { duration, retimedWaypoints } = await recordingPass(steps, waypoints, jobDir);
  console.log(`[Executor] Recording complete: ${duration}ms`);

  // Build event log from re-timed waypoints (Remotion uses these for cursor + zoom)
  const events: ClickEvent[] = retimedWaypoints.map((wp) => ({
    x: wp.x,
    y: wp.y,
    timestamp: wp.timestamp,
    label: wp.label,
    type: wp.type,
    typingDuration: wp.typingDuration,
  }));

  const eventLog: EventLog = {
    events,
    duration,
    viewport: VIEWPORT,
    url: steps.find((s) => s.action === "navigate")?.url || "",
  };
  fs.writeFileSync(eventsPath, JSON.stringify(eventLog, null, 2));

  return { videoPath, eventsPath, duration };
}
