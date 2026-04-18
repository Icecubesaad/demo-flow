import { chromium, Browser, BrowserContext, Page } from "playwright";
import { ClickEvent, EventLog, StepInstruction } from "@/remotion/types";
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
 * Get the center coordinates of an element matching a selector.
 */
async function getElementCenter(
  page: Page,
  selector: string
): Promise<{ x: number; y: number } | null> {
  try {
    const el = page.locator(selector).first();
    const box = await el.boundingBox({ timeout: 3000 });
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
  const startTime = Date.now();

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
    const totalSteps = steps.length;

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
          break;
        }

        case "click": {
          const selector = step.selector;
          if (!selector) break;

          const center = await getElementCenter(page, selector);
          if (center) {
            // Smooth cursor movement to element
            await smoothMouseMove(page, center.x, center.y);
            await page.waitForTimeout(200);
            events.push({
              x: center.x,
              y: center.y,
              timestamp: Date.now() - startTime,
              label: step.label || `click: ${selector}`,
            });
          }

          // Click the element with graceful failure
          try {
            console.log(`[Executor] Clicking: ${selector}`);
            await page.locator(selector).first().click({ timeout: 3000 });
            await page.waitForTimeout(800);
          } catch {
            console.warn(`[Executor] Click failed for selector: ${selector}, skipping`);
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
          const selector = step.selector;
          if (!selector) break;

          const center = await getElementCenter(page, selector);
          if (center) {
            await smoothMouseMove(page, center.x, center.y);
            await page.waitForTimeout(200);
            // Click to focus the input
            await page.mouse.click(center.x, center.y);
            await page.waitForTimeout(300);
            events.push({
              x: center.x,
              y: center.y,
              timestamp: Date.now() - startTime,
              label: step.label || `type into: ${selector}`,
            });
          }

          // Type with realistic delay
          try {
            console.log(`[Executor] Typing into: ${selector}`);
            await page.locator(selector).first().fill("");
            if (step.value) {
              await page.keyboard.type(step.value, { delay: 50 });
            }
            await page.waitForTimeout(500);
          } catch {
            console.warn(`[Executor] Type failed for selector: ${selector}, skipping`);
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
