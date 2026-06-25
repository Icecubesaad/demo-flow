import { Page } from "playwright";

export interface PageReadinessResult {
  ready: boolean;
  waitedMs: number;
  reason?: string;
  sawLoader: boolean;
  sawStreaming: boolean;
  timedOut: boolean;
}

/**
 * Ensures the page is in a stable, observable state before the agent captures a snapshot.
 * Blocks on visible loaders, ongoing route transitions, and AI streaming text.
 * Returns a structured result for diagnostics and event injection.
 */
export async function waitForPageReadiness(page: Page, timeoutMs = 8000): Promise<PageReadinessResult> {
  const start = Date.now();
  let sawLoader = false;
  let sawStreaming = false;
  let reason: string | undefined;
  
  // 1. Wait for generic route loading to settle
  try {
    // If the page is in the middle of a hard navigation, this waits for domcontentloaded
    await page.waitForLoadState("domcontentloaded", { timeout: 2000 });
  } catch {
    // Timeout is fine, we continue
  }

  // 2. Wait for loaders/spinners to disappear
  // IMPORTANT: Do NOT use [class*="loader"] or [class*="spinner"] — these substring-match
  // Next.js image optimization classes (e.g. "next-image-loader") that are permanently visible,
  // causing the readiness check to burn 8+ seconds on every step.
  const loaderSelectors = '.spinner, .loader, [aria-busy="true"], .loading, [role="progressbar"], [data-loading="true"]';
  try {
    let loaderVisible = await page.locator(loaderSelectors).first().isVisible({ timeout: 500 }).catch(() => false);
    if (loaderVisible) {
      sawLoader = true;
      while (loaderVisible && Date.now() - start < timeoutMs) {
        await page.waitForTimeout(300);
        loaderVisible = await page.locator(loaderSelectors).first().isVisible().catch(() => false);
      }
      if (!loaderVisible) {
        reason = "Loader disappeared";
      }
    }
  } catch {}

  // 3. Wait for AI Streaming / Text stabilization
  // Heuristic: check total text length of the document body. If it's steadily increasing, wait for it to stabilize.
  try {
    let previousTextLength = await page.evaluate(() => document.body?.innerText?.length || 0);
    let stableChecks = 0;
    while (Date.now() - start < timeoutMs) {
      await page.waitForTimeout(300);
      const currentTextLength = await page.evaluate(() => document.body?.innerText?.length || 0);
      
      // If text increased, it might be streaming or rendering
      if (currentTextLength > previousTextLength) {
        stableChecks = 0; // reset stabilization counter
        previousTextLength = currentTextLength;
        sawStreaming = true;
      } else {
        stableChecks++;
        // If it remained stable for 3 checks (~900ms), we consider it settled
        if (stableChecks >= 3) {
           if (sawStreaming) reason = "Streaming text stabilized";
           break; 
        }
      }
    }
  } catch {}

  // Final micro-settle for layout calculations
  await page.waitForTimeout(150);

  const waitedMs = Date.now() - start;
  const timedOut = waitedMs >= timeoutMs;

  return {
    ready: !timedOut,
    waitedMs,
    reason: reason || (timedOut ? "Timed out waiting for page readiness" : "Page settled"),
    sawLoader,
    sawStreaming,
    timedOut,
  };
}
