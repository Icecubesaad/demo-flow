import { chromium, Browser, BrowserContext, Page, Locator } from "playwright";
import { ActivitySegment, ClickEvent, EventLog, StepInstruction } from "@/remotion/types";
import { resolveElementWithVision, verifyCoordinate, checkElementVisible } from "@/lib/vision-resolver";
import { getAccessibilityTree, matchA11yNode } from "@/lib/a11y-tree";
import { moderateScreenshot } from "@/lib/content-moderate";
import { validateFlowOutcome } from "@/lib/quality-gate";
import { getProjectRoot } from "@/lib/project-root";
import path from "path";
import fs from "fs";

export const CAPTURE_PRESETS = {
  laptop: { width: 1440, height: 900 },  // Laptop — content fills naturally, best for most sites
  hd:     { width: 1920, height: 1080 }, // Full HD — good for wide sites
  qhd:    { width: 2560, height: 1440 }, // QHD — only for ultra-wide dashboards
  uhd:    { width: 3840, height: 2160 },
} as const;
export type CaptureTier = keyof typeof CAPTURE_PRESETS;
export type Viewport = { width: number; height: number };

/**
 * Resolve a capture viewport from an explicit tier (preferred), an env
 * default, or the laptop fallback. Pure function — never reads/mutates
 * process.env per request.
 */
export function resolveViewport(tier?: CaptureTier | string): Viewport {
  const explicit = tier as CaptureTier | undefined;
  if (explicit && explicit in CAPTURE_PRESETS) return CAPTURE_PRESETS[explicit];
  const envTier = (process.env.DEMOFLOW_CAPTURE_TIER ?? "laptop") as CaptureTier;
  return CAPTURE_PRESETS[envTier in CAPTURE_PRESETS ? envTier : "laptop"];
}

const VIDEOS_DIR = path.join(getProjectRoot(), "videos");
const BROWSER_LAUNCH_TIMEOUT_MS = 20_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);
}

export interface ExecutionResult {
  videoPath: string;
  eventsPath: string;
  duration: number;
}

// ─── Auth options ──────────────────────────────────────────────────

export interface AuthOptions {
  mode: "none" | "cookies" | "storageState" | "browserbase";
  cookies?: Array<{
    name: string;
    value: string;
    domain: string;
    path?: string;
    expires?: number;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: "Strict" | "Lax" | "None";
  }>;
  storageState?: object;
  browserbaseContextId?: string;
}

// ─── Cookie banner auto-dismiss ────────────────────────────────────
// Best-effort: try a list of common selectors; click the first visible.
// Silent on failure (banner may not exist).
const COOKIE_BANNER_SELECTORS = [
  'button:has-text("Accept all")',
  'button:has-text("Accept All")',
  'button:has-text("Accept")',
  'button:has-text("Allow all")',
  'button:has-text("Allow All")',
  'button:has-text("I agree")',
  'button:has-text("Got it")',
  'button:has-text("OK")',
  '[aria-label*="accept" i][role="button"]',
  '[id*="accept" i][role="button"]',
];

async function dismissCookieBanner(page: Page): Promise<void> {
  for (const sel of COOKIE_BANNER_SELECTORS) {
    try {
      const el = page.locator(sel).first();
      if (await el.isVisible({ timeout: 500 })) {
        await el.click({ timeout: 1000 });
        await page.waitForTimeout(500);
        console.log(`[CookieBanner] Dismissed via: ${sel}`);
        return;
      }
    } catch {
      // try next selector
    }
  }
}

// Smart navigation wait: prefer networkidle (signals SPA hydration done),
// fall back to fixed timeout if networkidle takes too long.
async function smartNavWait(page: Page): Promise<void> {
  try {
    await page.waitForLoadState("networkidle", { timeout: 5000 });
  } catch {
    await page.waitForTimeout(1500);
  }
}

async function makeContext(
  browser: Browser,
  viewport: Viewport,
  auth?: AuthOptions,
  recordVideo?: { dir: string; size: { width: number; height: number } }
): Promise<BrowserContext> {
  const opts: Record<string, unknown> = { viewport };
  if (recordVideo) {
    opts.recordVideo = recordVideo;
  }
  if (auth?.mode === "storageState" && auth.storageState) {
    opts.storageState = auth.storageState;
  }
  const ctx = await browser.newContext(opts);
  if (auth?.mode === "cookies" && auth.cookies?.length) {
    await ctx.addCookies(auth.cookies);
  }
  return ctx;
}

/**
 * Detect streaming content (e.g. AI response generation) by monitoring
 * document.body.innerText length changes.
 * Returns { streamStart, streamEnd } in absolute timestamps (Date.now()),
 * or null if no streaming was detected.
 */
async function detectStreaming(page: Page, maxMs = 30000): Promise<{ streamStart: number; streamEnd: number } | null> {
  const start = Date.now();
  let lastSize = 0;
  let streamStart = -1;
  let streamEnd = -1;
  while (Date.now() - start < maxMs) {
    const size = await page.evaluate(() => document.body.innerText.length).catch(() => lastSize);
    if (size > lastSize + 5) {
      if (streamStart === -1) streamStart = Date.now();
      streamEnd = Date.now();
    } else if (streamStart !== -1 && Date.now() - streamEnd > 1500) {
      return { streamStart, streamEnd };
    }
    lastSize = size;
    await page.waitForTimeout(200);
  }
  return streamStart !== -1 ? { streamStart, streamEnd } : null;
}

/**
 * Type text with natural human-like variable delays.
 * Returns the total typing duration in ms.
 */
async function typeNaturally(page: Page, text: string): Promise<number> {
  const start = Date.now();
  for (const char of text) {
    let delay: number;
    if (char === " ") delay = 60 + Math.random() * 40;
    else if (".,!?;:".includes(char)) delay = 100 + Math.random() * 80;
    else delay = 30 + Math.random() * 50;
    await page.keyboard.type(char, { delay: 0 });
    await page.waitForTimeout(delay);
  }
  return Date.now() - start;
}

// getPageElements removed — superseded by vision-resolver's getPageElementHints

/**
 * Strip trailing generic words from element descriptions.
 * e.g. "email input field" → "email", "Sign in button" → "Sign in"
 */
function stripElementDescription(desc: string): string {
  return desc.replace(/\s+(button|field|link|input|tab|menu|section|area|element)s?(\s+(button|field|link|input|tab|menu|section|area|element)s?)*$/i, "").trim();
}

/**
 * Resolve an element to pixel coordinates using vision + fallback locators.
 * Returns {x, y} in viewport coordinates, or null if unresolvable.
 */
async function resolveElement(
  page: Page,
  description: string,
  viewport: Viewport
): Promise<{ x: number; y: number; boundingBox?: { x: number; y: number; width: number; height: number } } | null> {
  const strippedDesc = stripElementDescription(description);

  // 1. Try vision-grounded resolution (screenshot + GPT-4.1-mini)
  try {
    const visionResult = await resolveElementWithVision(page, description);
    if (visionResult && visionResult.confidence > 0.3) {
      // Sanity check: coordinates should be reasonable (not at extreme edges)
      const EDGE_MARGIN = 50;
      const isNearEdge =
        visionResult.x < EDGE_MARGIN ||
        visionResult.x > viewport.width - EDGE_MARGIN ||
        visionResult.y < EDGE_MARGIN ||
        visionResult.y > viewport.height - EDGE_MARGIN;

      if (isNearEdge && visionResult.confidence < 0.7) {
        console.log(
          `[Executor] Vision coords near edge with low confidence for "${description}", trying fallback`
        );
      } else {
        console.log(
          `[Executor] Vision resolved "${description}" → (${visionResult.x}, ${visionResult.y}) conf=${visionResult.confidence.toFixed(2)}`
        );
        let boundingBox = undefined;
        try {
          boundingBox = await page.evaluate(({ x, y }) => {
            const el = document.elementFromPoint(x, y);
            if (el) {
              const rect = el.getBoundingClientRect();
              return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
            }
            return null;
          }, { x: visionResult.x, y: visionResult.y });
        } catch {}
        return { x: visionResult.x, y: visionResult.y, boundingBox: boundingBox || undefined };
      }
    }
    if (visionResult) {
      console.log(
        `[Executor] Vision low confidence for "${description}" (${visionResult.confidence.toFixed(2)}), falling back to DOM`
      );
    }
  } catch (err) {
    console.log(`[Executor] Vision resolution failed for "${description}": ${err instanceof Error ? err.message : err}`);
  }

  // 2. Fallback: use Playwright locators to find element and get center
  const isInputLike = /input|field|textbox|email|password|search|username/i.test(description);
  let locator: Locator | null = null;

  // 2a. For input-like descriptions, try getByLabel first
  if (isInputLike) {
    try {
      const loc = page.getByLabel(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByLabel("${strippedDesc}") resolved (${count} match(es))`);
        locator = loc.first();
      }
    } catch { }

    if (!locator) {
      try {
        const loc = page.getByPlaceholder(strippedDesc);
        const count = await loc.count();
        if (count > 0) {
          console.log(`[Executor] Fallback getByPlaceholder("${strippedDesc}") resolved (${count} match(es))`);
          locator = loc.first();
        }
      } catch { }
    }
  }

  // 2b. Try getByRole with stripped description as name
  if (!locator) {
    try {
      const roles = isInputLike
        ? ["textbox", "searchbox"]
        : ["button", "link", "textbox", "searchbox", "heading"];
      for (const role of roles) {
        const loc = page.getByRole(role as "button" | "link" | "textbox" | "searchbox" | "heading", { name: strippedDesc });
        const count = await loc.count();
        if (count > 0) {
          console.log(`[Executor] Fallback getByRole(${role}, { name: "${strippedDesc}" }) resolved (${count} match(es))`);
          locator = loc.first();
          break;
        }
      }
    } catch { }
  }

  // 2c. getByLabel (for non-input descriptions)
  if (!locator && !isInputLike) {
    try {
      const loc = page.getByLabel(strippedDesc);
      const count = await loc.count();
      if (count > 0) {
        console.log(`[Executor] Fallback getByLabel("${strippedDesc}") resolved (${count} match(es))`);
        locator = loc.first();
      }
    } catch { }
  }

  // 2d. getByText with exact match
  if (!locator) {
    try {
      for (const text of [description, strippedDesc]) {
        const fallback = page.getByText(text, { exact: true });
        const count = await fallback.count();
        if (count > 0) {
          console.log(`[Executor] Fallback getByText(exact) resolved "${text}" (${count} match(es))`);
          locator = fallback.first();
          break;
        }
      }
    } catch { }
  }

  // 2e. getByText with partial match
  if (!locator) {
    try {
      for (const text of [description, strippedDesc]) {
        const fallback = page.getByText(text);
        const count = await fallback.count();
        if (count > 0) {
          console.log(`[Executor] Fallback getByText(partial) resolved "${text}" (${count} match(es))`);
          locator = fallback.first();
          break;
        }
      }
    } catch { }
  }

  // Convert locator to coordinates
  if (locator) {
    const center = await getLocatorCenter(locator);
    if (center) {
      console.log(`[Executor] DOM fallback resolved "${description}" → (${center.x}, ${center.y})`);
      return center;
    }
  }

  return null;
}

/**
 * Get the center coordinates of a locator, plus the full bounding box.
 */
async function getLocatorCenter(
  locator: Locator
): Promise<{ x: number; y: number; boundingBox?: { x: number; y: number; width: number; height: number } } | null> {
  try {
    const box = await locator.boundingBox({ timeout: 3000 });
    if (!box) return null;
    return {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      boundingBox: { x: box.x, y: box.y, width: box.width, height: box.height },
    };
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
  type?: "click" | "type" | "navigate" | "scroll" | "screenshot" | "highlight" | "follow" | "hover" | "select";
  typingDuration?: number;
  duration?: number;
  value?: string;
  // ── Select overlay fields ──
  options?: string[];
  selectedValue?: string;
  selectDuration?: number;
  // ── Bounding box for zoom panning ──
  boundingBox?: { x: number; y: number; width: number; height: number };
}

// ─── Scout pass ──────────────────────────────────────────────────
// Walks the flow WITHOUT recording. Resolves all elements, records
// their positions, and builds the full cursor waypoint timeline.
async function scoutPass(
  steps: StepInstruction[],
  viewport: Viewport,
  onProgress?: (step: number, total: number) => void,
  auth?: AuthOptions,
  finalScreenshotPath?: string,
): Promise<{ waypoints: CursorWaypoint[]; skippedSteps: Array<{ index: number; reason: string }> }> {
  const browser = await withTimeout(
    chromium.launch({ headless: true }),
    BROWSER_LAUNCH_TIMEOUT_MS,
    "Browser launch"
  );
  const context = await makeContext(browser, viewport, auth);
  const page = await context.newPage();

  const waypoints: CursorWaypoint[] = [];
  const skippedSteps: Array<{ index: number; reason: string }> = [];
  const startTime = Date.now();
  let currentX = viewport.width / 2;
  let currentY = viewport.height / 2;
  let firstNavigate = true;

  // Cache for resolved coordinates per page
  const coordCache = new Map<string, { x: number; y: number; boundingBox?: { x: number; y: number; width: number; height: number } } | null>();

  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      onProgress?.(i, steps.length);

      switch (step.action) {
        case "navigate": {
          if (!step.url) break;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: navigate → ${step.url}`);
          try {
            await page.goto(step.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          } catch {
            console.log(`[Scout] Navigation timeout, retrying...`);
            await page.goto(step.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          }
          await smartNavWait(page);
          await dismissCookieBanner(page);
          currentX = viewport.width / 2;
          currentY = viewport.height / 2;
          waypoints.push({
            x: currentX, y: currentY,
            timestamp: Date.now() - startTime,
            label: `navigate: ${step.url}`,
            type: "navigate",
          });
          coordCache.clear();

          if (firstNavigate) {
            firstNavigate = false;
            const tmpPath = path.join(VIDEOS_DIR, `_mod_${Date.now()}.jpg`);
            await page.screenshot({ path: tmpPath, type: "jpeg" });
            const moderation = await moderateScreenshot(tmpPath);
            try { fs.unlinkSync(tmpPath); } catch { }
            if (!moderation.safe) {
              throw new Error(`Content policy: ${moderation.reason}`);
            }
          }

          break;
        }

        case "click": {
          const target = step.description || step.selector;
          if (!target) break;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: click → ${target}`);
          const coord = coordCache.get(target) ?? await resolveElement(page, target, viewport);
          if (!coordCache.has(target)) coordCache.set(target, coord);

          if (coord) {
            waypoints.push({
              x: coord.x, y: coord.y,
              timestamp: Date.now() - startTime,
              label: step.label || `click: ${target}`,
              type: "click",
              boundingBox: coord.boundingBox,
            });
            currentX = coord.x;
            currentY = coord.y;

            // Actually click to advance the page state
            try {
              const urlBefore = page.url();
              await page.mouse.click(coord.x, coord.y);
              await page.waitForTimeout(500);
              // Only clear cache + re-resolve if the page actually navigated
              const urlAfter = page.url();
              if (urlBefore !== urlAfter) {
                console.log(`[Scout] Page navigated: ${urlBefore} → ${urlAfter}`);
                coordCache.clear();
              }
            } catch {
              console.warn(`[Scout] Click failed for: ${target}`);
            }
          } else {
            console.warn(`[Scout] Could not locate: ${target}, skipping step ${i}`);
            skippedSteps.push({ index: i, reason: `Could not locate: ${target}` });
            break;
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
            x: viewport.width / 2, y: viewport.height / 2,
            timestamp: Date.now() - startTime,
            label: step.label || `scroll: ${pixels}px`,
            type: "scroll",
          });
          break;
        }

        case "scrollTo": {
          const target = step.description || step.label || "";
          if (!target) break;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: scrollTo → "${target}"`);

          const MAX_SCROLL_ATTEMPTS = 30;
          const SCROLL_INCREMENT = 300;
          let totalScrolled = 0;
          let found = false;

          for (let attempt = 0; attempt < MAX_SCROLL_ATTEMPTS; attempt++) {
            // Check if target element is visible in viewport (lightweight DOM check)
            const visible = await checkElementVisible(page, target);
            if (visible) {
              found = true;
              break;
            }

            // Check if we've reached the bottom of the page
            const atBottom = await page.evaluate(() =>
              window.scrollY + window.innerHeight >= document.body.scrollHeight - 10
            );
            if (atBottom) {
              console.log(`[Scout] scrollTo: reached page bottom without finding "${target}"`);
              break;
            }

            // Scroll down incrementally
            await page.mouse.wheel(0, SCROLL_INCREMENT);
            await page.waitForTimeout(300);
            totalScrolled += SCROLL_INCREMENT;
          }

          if (found) {
            console.log(`[Scout] scrollTo: found "${target}" after scrolling ${totalScrolled}px`);
          } else {
            console.warn(`[Scout] scrollTo: could not find "${target}" after ${totalScrolled}px, skipping step ${i}`);
            skippedSteps.push({ index: i, reason: `Could not find scroll target: ${target}` });
            break;
          }

          // Small settle pause
          await page.waitForTimeout(500);

          waypoints.push({
            x: viewport.width / 2, y: viewport.height / 2,
            timestamp: Date.now() - startTime,
            label: step.label || `scrollTo: ${target}`,
            type: "scroll",
          });

          // Clear coord cache since page content changed after scroll
          coordCache.clear();
          break;
        }

        case "type": {
          const target = step.description || step.selector;
          if (!target) break;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: type → ${target}`);
          const coord = coordCache.get(target) ?? await resolveElement(page, target, viewport);
          if (!coordCache.has(target)) coordCache.set(target, coord);

          if (coord) {
            const typingDuration = step.value ? step.value.length * 50 : 0;
            waypoints.push({
              x: coord.x, y: coord.y,
              timestamp: Date.now() - startTime,
              label: step.label || `type into: ${target}`,
              type: "type",
              typingDuration,
              boundingBox: coord.boundingBox,
              value: step.value,
            });
            currentX = coord.x;
            currentY = coord.y;

            // Actually type to advance the page state
            try {
              await page.mouse.click(coord.x, coord.y);
              await page.keyboard.press("Control+a");
              await page.keyboard.press("Backspace");
              if (step.value) {
                const typingDuration = await typeNaturally(page, step.value);
                // Update waypoint with actual typing duration
                const lastWp = waypoints[waypoints.length - 1];
                if (lastWp) lastWp.typingDuration = typingDuration;
              }
              await page.waitForTimeout(300);
            } catch {
              console.warn(`[Scout] Type failed for: ${target}`);
            }
          } else {
            console.warn(`[Scout] Could not locate: ${target}, skipping step ${i}`);
            skippedSteps.push({ index: i, reason: `Could not locate: ${target}` });
            break;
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

        case "waitFor": {
          const maxWait = step.maxWaitMs ?? 30000;
          const wfStart = Date.now();
          console.log(`[Scout] waitFor ${step.waitForType} "${step.waitForValue}" max ${maxWait}ms`);

          if (step.waitForType === "text") {
            try {
              await page.waitForFunction(
                (t: string) => document.body.innerText.toLowerCase().includes(t.toLowerCase()),
                step.waitForValue!,
                { timeout: maxWait, polling: 500 }
              );
            } catch { console.warn(`[Scout] waitFor text "${step.waitForValue}" timeout`); }
          } else if (step.waitForType === "element") {
            while (Date.now() - wfStart < maxWait) {
              const nodes = await getAccessibilityTree(page);
              if (matchA11yNode(step.waitForValue!, nodes)) break;
              await page.waitForTimeout(500);
            }
          } else if (step.waitForType === "elementGone") {
            while (Date.now() - wfStart < maxWait) {
              const nodes = await getAccessibilityTree(page);
              if (!matchA11yNode(step.waitForValue!, nodes)) break;
              await page.waitForTimeout(500);
            }
          }
          console.log(`[Scout] waitFor completed in ${Date.now() - wfStart}ms`);
          break;
        }

        case "highlight": {
          const target = step.description!;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: highlight → ${target}`);
          const coord = coordCache.get(target) ?? await resolveElement(page, target, viewport);
          if (!coordCache.has(target)) coordCache.set(target, coord);

          if (coord) {
            waypoints.push({
              x: coord.x, y: coord.y,
              timestamp: Date.now() - startTime,
              label: `highlight: ${target}`,
              type: "highlight",
              duration: step.duration ?? 2000,
              boundingBox: coord.boundingBox,
            });
            currentX = coord.x;
            currentY = coord.y;
            await page.waitForTimeout(step.duration ?? 2000);
          } else {
            console.warn(`[Scout] Could not locate: ${target}, skipping step ${i}`);
            skippedSteps.push({ index: i, reason: `Could not locate: ${target}` });
          }
          break;
        }

        case "hover": {
          const target = step.description!;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: hover → ${target}`);
          const coord = coordCache.get(target) ?? await resolveElement(page, target, viewport);
          if (!coordCache.has(target)) coordCache.set(target, coord);

          if (coord) {
            waypoints.push({
              x: coord.x, y: coord.y,
              timestamp: Date.now() - startTime,
              label: step.label || `hover: ${target}`,
              type: "hover",
              boundingBox: coord.boundingBox,
            });
            currentX = coord.x;
            currentY = coord.y;
            await page.mouse.move(coord.x, coord.y, { steps: 10 });
            await page.waitForTimeout(step.duration ?? 1000);
          } else {
            console.warn(`[Scout] Could not locate hover target: ${target}, skipping step ${i}`);
            skippedSteps.push({ index: i, reason: `Could not locate hover target: ${target}` });
          }
          break;
        }

        case "select": {
          const target = step.description!, value = step.value || step.text!;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: select "${value}" from "${target}"`);

          // 1. Try to find a native select element first
          let selectLocator = page.getByLabel(target);
          let selectCount = await selectLocator.count().catch(() => 0);
          if (!selectCount) {
            selectLocator = page.locator("select").filter({ hasText: target }).first();
            selectCount = await selectLocator.count().catch(() => 0);
          }
          if (!selectCount) {
            selectLocator = page.locator(`select#${target}, select[name="${target}"]`).first();
            selectCount = await selectLocator.count().catch(() => 0);
          }

          // If a visible native select element is found, use it
          if (selectCount > 0 && await selectLocator.isVisible().catch(() => false)) {
            const coord = await getLocatorCenter(selectLocator);
            if (coord) {
              const optionLabels = await selectLocator.locator("option").allTextContents().catch(() => [] as string[]);
              try { await selectLocator.selectOption({ label: value }); }
              catch (e) { console.warn(`[Scout] Native select failed: ${e}`); }

              waypoints.push({
                x: coord.x,
                y: coord.y,
                timestamp: Date.now() - startTime,
                label: `select: ${value}`,
                type: "select",
                options: optionLabels.filter(Boolean),
                selectedValue: value,
                selectDuration: 1200,
                boundingBox: coord.boundingBox,
              });
              currentX = coord.x;
              currentY = coord.y;
              await page.waitForTimeout(300);
              break;
            }
          }

          // 2. Custom dropdown fallback path (button + ul/li listbox)
          console.log(`[Scout] Custom dropdown path for "${target}"`);
          const dropdownTriggerCoord = await resolveElement(page, target, viewport);
          if (dropdownTriggerCoord) {
            // Check if custom dropdown is already open (options are visible)
            const isDropdownOpen = await page.evaluate(() => {
              const sel = '.custom-dropdown-item, [role="option"], [role="menuitem"], li[class*="option"], li[class*="item"]';
              return Array.from(document.querySelectorAll(sel)).some(el => {
                const rect = el.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).display !== 'none';
              });
            });

            // Always push the trigger click waypoint for smooth cursor pathing and camera zooming
            waypoints.push({
              x: dropdownTriggerCoord.x,
              y: dropdownTriggerCoord.y,
              timestamp: Date.now() - startTime,
              label: `open dropdown: ${target}`,
              type: "click",
              boundingBox: dropdownTriggerCoord.boundingBox,
            });

            if (!isDropdownOpen) {
              await page.mouse.click(dropdownTriggerCoord.x, dropdownTriggerCoord.y);
              await page.waitForTimeout(600); // Wait for dropdown open animation
            } else {
              console.log(`[Scout] Dropdown already open, skipping trigger click`);
            }

            // Locate and click the option
            console.log(`[Scout] Locating option "${value}" inside custom dropdown`);
            const optionCoord = await resolveElement(page, value, viewport);
            if (optionCoord) {
              waypoints.push({
                x: optionCoord.x,
                y: optionCoord.y,
                timestamp: Date.now() - startTime,
                label: `click option: ${value}`,
                type: "click",
                boundingBox: optionCoord.boundingBox,
              });
              await page.mouse.click(optionCoord.x, optionCoord.y);
              await page.waitForTimeout(500);
            } else {
              console.warn(`[Scout] Could not locate option "${value}" in custom dropdown`);
              skippedSteps.push({ index: i, reason: `Could not locate option "${value}"` });
            }
          } else {
            console.warn(`[Scout] Could not locate dropdown trigger: ${target}`);
            skippedSteps.push({ index: i, reason: `Could not locate dropdown trigger: ${target}` });
          }

          await page.waitForTimeout(300);
          break;
        }

        case "keyCombo": {
          const key = step.value || step.text;
          console.log(`[Scout] Step ${i + 1}/${steps.length}: keyCombo → ${key}`);
          await page.keyboard.press(key!);
          await page.waitForTimeout(500);
          break;
        }

        case "submit": {
          console.log(`[Scout] Step ${i + 1}/${steps.length}: submit (Enter)`);
          await page.keyboard.press("Enter");
          await page.waitForTimeout(300);
          break;
        }
      }
    }

    // Capture final-page screenshot for post-scout validation
    if (finalScreenshotPath) {
      try {
        await page.screenshot({ path: finalScreenshotPath, type: "jpeg", fullPage: false });
      } catch (err) {
        console.warn(`[Scout] Failed to capture final screenshot: ${err instanceof Error ? err.message : err}`);
      }
    }
  } finally {
    await context.close();
    await browser.close();
  }

  return { waypoints, skippedSteps };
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
  jobDir: string,
  viewport: Viewport,
  auth?: AuthOptions
): Promise<{ videoPath: string; duration: number; retimedWaypoints: CursorWaypoint[]; activitySegments: ActivitySegment[] }> {
  const videoPath = path.join(jobDir, "raw.webm");

  const browser = await withTimeout(
    chromium.launch({ headless: true }),
    BROWSER_LAUNCH_TIMEOUT_MS,
    "Browser launch"
  );
  const context = await makeContext(browser, viewport, auth, {
    dir: jobDir,
    size: viewport,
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
  const activitySegments: ActivitySegment[] = [];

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

  // Helper: verify coordinate with a strict 5s timeout to prevent stalling
  async function timedVerify(
    target: string,
    coord: { x: number; y: number }
  ): Promise<{ matches: boolean; newCoord?: { x: number; y: number } }> {
    try {
      const result = await Promise.race([
        verifyCoordinate(page, target, coord),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("verify timeout")), 5000)
        ),
      ]);
      return result;
    } catch {
      console.warn(`[Recording] Verification timed out for "${target}", using cached coord`);
      return { matches: true };
    }
  }

  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      switch (step.action) {
        case "navigate": {
          if (!step.url) break;
          const navStart = Date.now() - startTime;
          await page.goto(step.url, { waitUntil: "domcontentloaded", timeout: 30000 });
          await smartNavWait(page);
          await dismissCookieBanner(page);
          await page.waitForTimeout(500);
          consumeWaypoint();
          activitySegments.push({ startMs: navStart, endMs: Date.now() - startTime, label: `navigate: ${step.url}` });
          break;
        }

        case "click": {
          const target = step.description || step.selector;
          if (!target) break;
          // Peek at the scout waypoint for its coordinates (don't timestamp yet)
          const clickWpIdx = waypointIdx;
          if (clickWpIdx >= waypoints.length) {
            console.warn(`[Recording] No waypoint for click: ${target}, skipping`);
            break;
          }
          const clickScoutWp = waypoints[clickWpIdx];

          // Verify cached coordinate still matches the expected element
          let clickX = clickScoutWp.x;
          let clickY = clickScoutWp.y;
          const verify = await timedVerify(target, { x: clickScoutWp.x, y: clickScoutWp.y });
          if (!verify.matches && verify.newCoord) {
            clickX = verify.newCoord.x;
            clickY = verify.newCoord.y;
            console.log(`[Recording] Coord drift detected for "${target}", re-resolved to (${clickX}, ${clickY})`);
          }

          // NOW consume the waypoint — timestamp matches the visible action start
          consumeWaypoint();
          const lastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
          if (lastRetimed) {
            lastRetimed.x = clickX;
            lastRetimed.y = clickY;
          }

          // ── ACTIVITY START: cursor movement + click ──
          const clickActivityStart = Date.now() - startTime;

          // Move cursor to target position
          await page.mouse.move(clickX, clickY, { steps: 15 });
          await page.waitForTimeout(100);
          // Click at the (possibly corrected) position
          const urlBefore = page.url();
          await page.mouse.click(clickX, clickY);
          // Brief pause so the click visual registers in the recording
          await page.waitForTimeout(500);

          // ── ACTIVITY END (click itself) ──
          activitySegments.push({ startMs: clickActivityStart, endMs: Date.now() - startTime, label: `click: ${target}` });

          // Now wait for any page navigation (this is DEAD TIME the trimmer will cut)
          await page.waitForTimeout(500);
          const urlAfter = page.url();
          if (urlBefore !== urlAfter) {
            console.log(`[Recording] Page navigated after click: ${urlBefore} → ${urlAfter}`);
            // Mark this event as causing navigation (used by cursor path for zoom decisions)
            const navRetimed = retimedWaypoints[retimedWaypoints.length - 1];
            if (navRetimed) {
              (navRetimed as CursorWaypoint & { causedNavigation?: boolean }).causedNavigation = true;
            }
            try {
              await page.waitForLoadState("networkidle", { timeout: 10000 });
            } catch {
              await page.waitForLoadState("domcontentloaded", { timeout: 5000 });
            }
            // Brief settle after page load — new activity segment for the loaded page
            await page.waitForTimeout(200);
            const pageLoadedStart = Date.now() - startTime;
            await page.waitForTimeout(800);
            activitySegments.push({ startMs: pageLoadedStart, endMs: Date.now() - startTime, label: `page-loaded: ${urlAfter}` });
          } else {
            await page.waitForTimeout(200);
          }
          break;
        }

        case "scroll": {
          const pixels = step.pixels || 500;
          const scrollActivityStart = Date.now() - startTime;
          const scrollSteps = 5;
          const scrollPerStep = pixels / scrollSteps;
          for (let s = 0; s < scrollSteps; s++) {
            await page.mouse.wheel(0, scrollPerStep);
            await page.waitForTimeout(100);
          }
          await page.waitForTimeout(400);
          consumeWaypoint();
          activitySegments.push({ startMs: scrollActivityStart, endMs: Date.now() - startTime, label: `scroll: ${pixels}px` });
          break;
        }

        case "scrollTo": {
          const scrollToTarget = step.description || step.label || "";
          if (!scrollToTarget) break;
          console.log(`[Recording] scrollTo → "${scrollToTarget}"`);
          const scrollToStart = Date.now() - startTime;

          const MAX_SCROLL_ATTEMPTS = parseInt(process.env.MAX_SCROLL_ATTEMPTS ?? "100", 10);
          const SCROLL_INCREMENT = 500;
          let totalScrolled = 0;
          let lastHeight = 0;

          for (let attempt = 0; attempt < MAX_SCROLL_ATTEMPTS; attempt++) {
            const visible = await checkElementVisible(page, scrollToTarget);
            if (visible) {
              console.log(`[Recording] scrollTo: found "${scrollToTarget}" after ${totalScrolled}px`);
              break;
            }

            const atBottom = await page.evaluate(() =>
              window.scrollY + window.innerHeight >= document.body.scrollHeight - 10
            );
            if (atBottom) break;

            // Smooth incremental scroll for the recording
            const microSteps = 3;
            const microScroll = SCROLL_INCREMENT / microSteps;
            for (let s = 0; s < microSteps; s++) {
              await page.mouse.wheel(0, microScroll);
              await page.waitForTimeout(100);
            }
            totalScrolled += SCROLL_INCREMENT;

            // Detect infinite scroll / lazy loading
            const h = await page.evaluate(() => document.documentElement.scrollHeight);
            if (h === lastHeight) break;
            lastHeight = h;
          }

          await page.waitForTimeout(500);
          consumeWaypoint();
          activitySegments.push({ startMs: scrollToStart, endMs: Date.now() - startTime, label: `scrollTo: ${scrollToTarget}` });
          break;
        }

        case "type": {
          const typeTarget = step.description || step.selector;
          if (!typeTarget) break;
          // Peek at the scout waypoint for coordinates (don't timestamp yet)
          const typeWpIdx = waypointIdx;
          if (typeWpIdx >= waypoints.length) {
            console.warn(`[Recording] No waypoint for type: ${typeTarget}, skipping`);
            break;
          }
          const typeScoutWp = waypoints[typeWpIdx];

          // Verify cached coordinate still matches the expected element
          let typeClickX = typeScoutWp.x;
          let typeClickY = typeScoutWp.y;
          const typeVerify = await timedVerify(typeTarget, { x: typeScoutWp.x, y: typeScoutWp.y });
          if (!typeVerify.matches && typeVerify.newCoord) {
            typeClickX = typeVerify.newCoord.x;
            typeClickY = typeVerify.newCoord.y;
            console.log(`[Recording] Coord drift detected for "${typeTarget}", re-resolved to (${typeClickX}, ${typeClickY})`);
          }

          // NOW consume the waypoint — timestamp matches the visible action start
          consumeWaypoint();
          const typeLastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
          if (typeLastRetimed) {
            typeLastRetimed.x = typeClickX;
            typeLastRetimed.y = typeClickY;
          }

          // ── ACTIVITY START: cursor move + focus + type ──
          const typeActivityStart = Date.now() - startTime;

          // Move cursor to input position
          await page.mouse.move(typeClickX, typeClickY, { steps: 15 });
          await page.waitForTimeout(100);
          // Click to focus the input
          await page.mouse.click(typeClickX, typeClickY);
          await page.waitForTimeout(100);
          // Clear and type using keyboard (no locator needed)
          await page.keyboard.press("Control+a");
          await page.keyboard.press("Backspace");
          if (step.value) {
            const typingDuration = await typeNaturally(page, step.value);
            // Update retimed waypoint with actual typing duration
            const lastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
            if (lastRetimed) lastRetimed.typingDuration = typingDuration;
          }
          // Short pause after typing completes
          await page.waitForTimeout(400);

          // ── ACTIVITY END ──
          activitySegments.push({ startMs: typeActivityStart, endMs: Date.now() - startTime, label: `type: ${typeTarget}` });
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

        case "waitFor": {
          const maxWait = step.maxWaitMs ?? 30000;
          const wfStart = Date.now();
          const waitForStart = Date.now() - startTime;
          console.log(`[Recording] waitFor ${step.waitForType} "${step.waitForValue}" max ${maxWait}ms`);

          // Capture initial scroll position for auto-scroll following
          const initialScrollY = await page.evaluate(() => window.scrollY).catch(() => 0);

          // Run streaming detection in parallel if this looks like an AI response wait
          const isStreamingWait = /response|answer|generated|reply/i.test(step.waitForValue || "");
          const streamingPromise = isStreamingWait ? detectStreaming(page, maxWait) : Promise.resolve(null);

          if (step.waitForType === "text") {
            try {
              await page.waitForFunction(
                (t: string) => document.body.innerText.toLowerCase().includes(t.toLowerCase()),
                step.waitForValue!,
                { timeout: maxWait, polling: 500 }
              );
            } catch { console.warn(`[Recording] waitFor text "${step.waitForValue}" timeout`); }
          } else if (step.waitForType === "element") {
            while (Date.now() - wfStart < maxWait) {
              const nodes = await getAccessibilityTree(page);
              if (matchA11yNode(step.waitForValue!, nodes)) break;
              await page.waitForTimeout(500);
            }
          } else if (step.waitForType === "elementGone") {
            while (Date.now() - wfStart < maxWait) {
              const nodes = await getAccessibilityTree(page);
              if (!matchA11yNode(step.waitForValue!, nodes)) break;
              await page.waitForTimeout(500);
            }
          }

          const streamingResult = await streamingPromise;
          const waitForEnd = Date.now() - startTime;
          console.log(`[Recording] waitFor completed in ${Date.now() - wfStart}ms`);

          // Auto-scroll following: adjust cursor position if page scrolled during wait
          const finalScrollY = await page.evaluate(() => window.scrollY).catch(() => 0);
          const scrollDelta = finalScrollY - initialScrollY;
          if (scrollDelta > 50) {
            const lastWp = retimedWaypoints[retimedWaypoints.length - 1];
            if (lastWp) {
              retimedWaypoints.push({
                x: lastWp.x,
                y: Math.max(50, lastWp.y - scrollDelta * 0.5),
                timestamp: Date.now() - startTime,
                label: "scroll-follow",
                type: "follow",
              });
            }
          }

          activitySegments.push({
            startMs: waitForStart,
            endMs: waitForEnd,
            label: `waitFor: ${step.waitForType}/${step.waitForValue}`,
          });

          if (streamingResult) {
            activitySegments.push({
              startMs: streamingResult.streamStart - startTime,
              endMs: streamingResult.streamEnd - startTime,
              label: `streaming: ${step.waitForValue}`,
            });
            console.log(`[Recording] Detected streaming window: ${streamingResult.streamEnd - streamingResult.streamStart}ms`);
          }
          break;
        }

        case "highlight": {
          const target = step.description!;
          const highlightWpIdx = waypointIdx;
          if (highlightWpIdx >= waypoints.length) {
            console.warn(`[Recording] No waypoint for highlight: ${target}, skipping`);
            break;
          }
          const highlightScoutWp = waypoints[highlightWpIdx];

          let highlightX = highlightScoutWp.x;
          let highlightY = highlightScoutWp.y;
          const verify = await timedVerify(target, { x: highlightScoutWp.x, y: highlightScoutWp.y });
          if (!verify.matches && verify.newCoord) {
            highlightX = verify.newCoord.x;
            highlightY = verify.newCoord.y;
          }

          consumeWaypoint();
          const lastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
          if (lastRetimed) {
            lastRetimed.x = highlightX;
            lastRetimed.y = highlightY;
          }

          const highlightActivityStart = Date.now() - startTime;
          const dwellMs = step.duration ?? 2000;

          // Move cursor to target (no click)
          await page.mouse.move(highlightX, highlightY, { steps: 15 });
          await page.waitForTimeout(100);
          // Dwell for visual emphasis
          await page.waitForTimeout(dwellMs);

          activitySegments.push({
            startMs: highlightActivityStart,
            endMs: Date.now() - startTime,
            label: `highlight: ${target}`,
          });
          break;
        }

        case "hover": {
          const target = step.description!;
          const hoverWpIdx = waypointIdx;
          if (hoverWpIdx >= waypoints.length) {
            console.warn(`[Recording] No waypoint for hover: ${target}, skipping`);
            break;
          }
          const hoverScoutWp = waypoints[hoverWpIdx];

          let hoverX = hoverScoutWp.x;
          let hoverY = hoverScoutWp.y;
          const verify = await timedVerify(target, { x: hoverScoutWp.x, y: hoverScoutWp.y });
          if (!verify.matches && verify.newCoord) {
            hoverX = verify.newCoord.x;
            hoverY = verify.newCoord.y;
          }

          consumeWaypoint();
          const lastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
          if (lastRetimed) {
            lastRetimed.x = hoverX;
            lastRetimed.y = hoverY;
          }

          const hoverActivityStart = Date.now() - startTime;
          await page.mouse.move(hoverX, hoverY, { steps: 15 });
          await page.waitForTimeout(step.duration ?? 1000);

          activitySegments.push({
            startMs: hoverActivityStart,
            endMs: Date.now() - startTime,
            label: `hover: ${target}`,
          });
          break;
        }

        case "select": {
          const target = step.description!, value = step.value || step.text!;
          console.log(`[Recording] Step select: "${value}" from "${target}"`);

          const selectWpIdx = waypointIdx;
          if (selectWpIdx >= waypoints.length) {
            console.warn(`[Recording] No waypoint for select: ${target}, skipping`);
            break;
          }
          const scoutWp = waypoints[selectWpIdx];

          // Check if custom dropdown (uses two click waypoints)
          if (scoutWp.type === "click") {
            console.log(`[Recording] Replaying custom select dropdown via click waypoints`);
            
            // 1. Move to trigger and click
            let triggerX = scoutWp.x;
            let triggerY = scoutWp.y;
            const verifyTrigger = await timedVerify(target, { x: scoutWp.x, y: scoutWp.y });
            if (!verifyTrigger.matches && verifyTrigger.newCoord) {
              triggerX = verifyTrigger.newCoord.x;
              triggerY = verifyTrigger.newCoord.y;
            }
            consumeWaypoint();
            const lastRetimed1 = retimedWaypoints[retimedWaypoints.length - 1];
            if (lastRetimed1) {
              lastRetimed1.x = triggerX;
              lastRetimed1.y = triggerY;
            }

            const clickActivityStart = Date.now() - startTime;
            await page.mouse.move(triggerX, triggerY, { steps: 15 });

            // Check if dropdown is already open
            const isDropdownOpen = await page.evaluate(() => {
              const sel = '.custom-dropdown-item, [role="option"], [role="menuitem"], li[class*="option"], li[class*="item"]';
              return Array.from(document.querySelectorAll(sel)).some(el => {
                const rect = el.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).display !== 'none';
              });
            });

            if (!isDropdownOpen) {
              await page.mouse.click(triggerX, triggerY);
              await page.waitForTimeout(600); // Animation wait
            } else {
              console.log(`[Recording] Dropdown already open, skipping trigger click`);
              await page.waitForTimeout(200); // Brief pause instead of full open animation
            }
            
            activitySegments.push({
              startMs: clickActivityStart,
              endMs: Date.now() - startTime,
              label: `open dropdown: ${target}`,
            });

            // 2. Move to option and click
            if (waypointIdx >= waypoints.length) {
              console.warn(`[Recording] Missing second waypoint for custom select: ${value}`);
              break;
            }
            const optionScoutWp = waypoints[waypointIdx];
            let optionX = optionScoutWp.x;
            let optionY = optionScoutWp.y;
            const verifyOption = await timedVerify(value, { x: optionScoutWp.x, y: optionScoutWp.y });
            if (!verifyOption.matches && verifyOption.newCoord) {
              optionX = verifyOption.newCoord.x;
              optionY = verifyOption.newCoord.y;
            }
            consumeWaypoint();
            const lastRetimed2 = retimedWaypoints[retimedWaypoints.length - 1];
            if (lastRetimed2) {
              lastRetimed2.x = optionX;
              lastRetimed2.y = optionY;
            }

            const optionActivityStart = Date.now() - startTime;
            await page.mouse.move(optionX, optionY, { steps: 15 });
            await page.mouse.click(optionX, optionY);
            await page.waitForTimeout(500);

            activitySegments.push({
              startMs: optionActivityStart,
              endMs: Date.now() - startTime,
              label: `click option: ${value}`,
            });

          } else {
            // Standard visible native select path
            const selectX = scoutWp.x;
            const selectY = scoutWp.y;
            consumeWaypoint();
            const lastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
            if (lastRetimed) {
              lastRetimed.x = selectX;
              lastRetimed.y = selectY;
            }

            const selectActivityStart = Date.now() - startTime;
            await page.mouse.move(selectX, selectY, { steps: 15 });
            await page.mouse.click(selectX, selectY);
            await page.waitForTimeout(100);

            try { await page.getByLabel(target).selectOption({ label: value }); }
            catch { try { await page.locator("select").filter({ hasText: target }).first().selectOption({ label: value }); }
                    catch (e) { console.warn(`[Recording] Select failed: ${e}`); } }

            const selectDur = lastRetimed?.selectDuration || 1200;
            await page.waitForTimeout(selectDur);

            activitySegments.push({
              startMs: selectActivityStart,
              endMs: Date.now() - startTime,
              label: `select: ${value}`,
            });
          }
          break;
        }

        case "keyCombo": {
          const key = step.value || step.text;
          console.log(`[Recording] Step keyCombo: ${key}`);
          await page.keyboard.press(key!);
          await page.waitForTimeout(500);
          break;
        }

        case "submit": {
          await page.keyboard.press("Enter");
          await page.waitForTimeout(300);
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

    return { videoPath, duration: Date.now() - startTime, retimedWaypoints, activitySegments };
  } catch (err) {
    await context.close().catch(() => { });
    await browser.close().catch(() => { });
    throw err;
  }
}

// ─── Main entry point ─────────────────────────────────────────────
export interface ExecuteFlowOptions {
  flowDescription?: string;  // for post-scout validation; if absent, skip validation
  captureTier?: CaptureTier | string; // per-job override; falls back to env default
}

export async function executeFlow(
  jobId: string,
  steps: StepInstruction[],
  onProgress?: (step: number, total: number) => void,
  auth?: AuthOptions,
  options?: ExecuteFlowOptions
): Promise<ExecutionResult> {
  // Resolve viewport per-job (no process.env mutation; safe under concurrency)
  const viewport = resolveViewport(options?.captureTier);
  console.log(`[Executor] Job ${jobId} viewport: ${viewport.width}x${viewport.height}`);

  const jobDir = path.join(VIDEOS_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const videoPath = path.join(jobDir, "raw.webm");
  const eventsPath = path.join(jobDir, "events.json");
  const finalShotPath = path.join(jobDir, "scout-final.jpg");

  // Pass 1: Scout — resolve all elements, build cursor path
  console.log(`[Executor] === Scout pass ===`);
  const scoutPromise = scoutPass(steps, viewport, onProgress, auth, finalShotPath);
  const scoutTimeout = new Promise<{ waypoints: CursorWaypoint[]; skippedSteps: Array<{ index: number; reason: string }> }>((_, reject) =>
    setTimeout(() => reject(new Error("Scout pass timed out after 180s")), 180000)
  );
  const { waypoints, skippedSteps } = await Promise.race([scoutPromise, scoutTimeout]);
  console.log(`[Executor] Scout complete: ${waypoints.length} waypoints, ${skippedSteps.length} skipped`);
  if (skippedSteps.length > 0) {
    for (const s of skippedSteps) {
      console.warn(`[Executor] Skipped step ${s.index}: ${s.reason}`);
    }
  }

  // Post-scout validation (Q6) — only if a flow description is provided.
  // Throws on failure so the retry orchestrator in route.ts can re-run the
  // pipeline with the failure as context.
  if (options?.flowDescription && fs.existsSync(finalShotPath)) {
    console.log(`[Executor] === Post-scout validation ===`);
    const v = await validateFlowOutcome(finalShotPath, options.flowDescription);
    if (!v.ok) {
      throw new Error(`Validation failed: ${v.reason}`);
    }
    console.log(`[Executor] Validation passed`);
  }

  // Pass 2: Recording — fast replay with video capture
  console.log(`[Executor] === Recording pass ===`);
  const { duration, retimedWaypoints, activitySegments } = await recordingPass(steps, waypoints, jobDir, viewport, auth);
  console.log(`[Executor] Recording complete: ${duration}ms, ${activitySegments.length} activity segments`);

  // Build event log from re-timed waypoints (Remotion uses these for cursor + zoom)
  const events: ClickEvent[] = retimedWaypoints.map((wp) => ({
    x: wp.x,
    y: wp.y,
    timestamp: wp.timestamp,
    label: wp.label,
    type: wp.type,
    typingDuration: wp.typingDuration,
    causedNavigation: (wp as CursorWaypoint & { causedNavigation?: boolean }).causedNavigation || undefined,
    duration: wp.duration,
    value: wp.value,
    options: wp.options,
    selectedValue: wp.selectedValue,
    selectDuration: wp.selectDuration,
    boundingBox: wp.boundingBox,
  }));

  const eventLog: EventLog = {
    events,
    duration,
    viewport,
    url: steps.find((s) => s.action === "navigate")?.url || "",
    activitySegments,
  };
  fs.writeFileSync(eventsPath, JSON.stringify(eventLog, null, 2));

  return { videoPath, eventsPath, duration };
}
