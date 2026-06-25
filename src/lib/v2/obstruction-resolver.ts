import { Page } from "playwright";

export interface ObstructionReport {
  hasObstruction: boolean;
  type?: "cookie_banner" | "modal" | "newsletter";
  dismissSelector?: string;
  /** Fraction of viewport area covered by the obstruction (0–1) */
  viewportCoverage?: number;
}

/**
 * Scan the page for visible obstruction overlays such as cookie consent banners,
 * email signup popups, or dialog modals, and return an obstruction report.
 *
 * Tags the dismiss button with a temporary `data-v2-dismiss` attribute to avoid
 * building fragile text-based selectors from raw user content.
 */
export async function detectObstruction(page: Page): Promise<ObstructionReport> {
  return await page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const viewportArea = viewportWidth * viewportHeight;

    const isVisible = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden" && parseFloat(style.opacity || "1") > 0;
    };

    // Remove any stale dismiss markers
    document.querySelectorAll("[data-v2-dismiss]").forEach((el) => el.removeAttribute("data-v2-dismiss"));

    // Find all visible divs, sections, dialogs, asides
    const candidates = Array.from(document.querySelectorAll("div, section, dialog, aside, [role='dialog']") as NodeListOf<HTMLElement>);

    for (const el of candidates) {
      if (!isVisible(el)) continue;

      const text = (el.textContent || "").toLowerCase();
      if (text.length > 2000) continue; // Skip huge layout containers

      const rect = el.getBoundingClientRect();
      const coverage = (rect.width * rect.height) / viewportArea;

      // 1. Detect Cookie Banner
      if (/(accept.*cookies|cookie.*policy|gdpr|we use cookies|cookies.*agree|consent.*cookies|allow.*cookies)/i.test(text)) {
        const buttons = Array.from(el.querySelectorAll("button, a, [role='button']") as NodeListOf<HTMLElement>)
          .filter(isVisible);

        for (const btn of buttons) {
          const btnText = (btn.textContent || "").toLowerCase().trim();
          if (/\b(accept|agree|allow|got it|understand|consent|close|dismiss)\b/i.test(btnText)) {
            btn.setAttribute("data-v2-dismiss", "true");
            return {
              hasObstruction: true,
              type: "cookie_banner" as const,
              dismissSelector: "[data-v2-dismiss=\"true\"]",
              viewportCoverage: coverage,
            };
          }
        }
      }

      // 2. Detect Modal/Newsletter Popup
      const isCenteredModal =
        rect.width > 200 &&
        rect.height > 200 &&
        rect.left > 10 &&
        rect.top > 10 &&
        Math.abs((rect.left + rect.width / 2) - viewportWidth / 2) < 150 &&
        Math.abs((rect.top + rect.height / 2) - viewportHeight / 2) < 150;

      const isDialogRole = el.getAttribute("role") === "dialog" || el.tagName.toLowerCase() === "dialog";
      
      const isChatWidget = 
        rect.width > 250 && rect.width < 500 &&
        rect.height > 300 && rect.height < 800 &&
        Math.abs(rect.bottom - viewportHeight) < 50 &&
        (Math.abs(rect.right - viewportWidth) < 50 || Math.abs(rect.left) < 50);

      // Chat widgets in corners that don't cover much viewport are harmless
      if (isChatWidget && coverage < 0.15) continue;

      if ((isCenteredModal || isDialogRole || isChatWidget) && (text.includes("subscribe") || text.includes("newsletter") || text.includes("sign up") || text.includes("join") || text.includes("discount") || text.includes("close") || text.includes("chat") || text.includes("message"))) {
        const closeButtons = Array.from(el.querySelectorAll("button, a, [role='button']") as NodeListOf<HTMLElement>)
          .filter(isVisible);

        for (const btn of closeButtons) {
          const btnText = (btn.textContent || "").toLowerCase().trim();
          const ariaLabel = (btn.getAttribute("aria-label") || "").toLowerCase();
          const className = (btn.className || "").toString().toLowerCase();

          if (
            btnText === "✕" ||
            btnText === "x" ||
            btnText === "close" ||
            btnText === "dismiss" ||
            btnText === "no thanks" ||
            ariaLabel.includes("close") ||
            ariaLabel.includes("dismiss") ||
            className.includes("close") ||
            className.includes("dismiss")
          ) {
            btn.setAttribute("data-v2-dismiss", "true");
            return {
              hasObstruction: true,
              type: (isCenteredModal ? "newsletter" : "modal") as "newsletter" | "modal",
              dismissSelector: "[data-v2-dismiss=\"true\"]",
              viewportCoverage: coverage,
            };
          }
        }

        // Default ESC backup if no explicit close button found
        return {
          hasObstruction: true,
          type: "modal" as const,
          dismissSelector: "body", // We will press ESC
          viewportCoverage: coverage,
        };
      }
    }

    return { hasObstruction: false };
  });
}

/**
 * Attempt to dismiss the obstruction found in the report.
 * Returns true only if the obstruction was actually cleared after dismissal.
 */
export async function dismissObstruction(page: Page, report: ObstructionReport): Promise<boolean> {
  if (!report.hasObstruction) return false;

  console.log(`[ObstructionResolver] Attempting to dismiss ${report.type} obstruction...`);

  try {
    if (report.dismissSelector === "body") {
      // Trigger Escape key to close general modal overlays
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      
      // Attempt click outside backdrop as fallback (top left corner)
      await page.mouse.click(10, 10).catch(() => {});
      await page.waitForTimeout(500);
    } else if (report.dismissSelector) {
      // Find element and click it
      const loc = page.locator(report.dismissSelector).first();
      const count = await loc.count();
      if (count > 0) {
        await loc.click({ timeout: 2000, force: true });
        await page.waitForTimeout(500);
      }
    }

    // Dynamic fallback: look for common close triggers on the page generally
    const recheck = await detectObstruction(page);
    if (!recheck.hasObstruction) {
      console.log(`[ObstructionResolver] Successfully dismissed ${report.type} obstruction.`);
      return true;
    }

    // Try common close triggers as last resort
    const commonCloseTriggers = [
      "button[aria-label*='close' i]",
      "button[aria-label*='dismiss' i]",
      "a[aria-label*='close' i]",
      ".modal-close",
      ".close-button",
      "[class*='close-modal' i]",
      "[class*='modal-close' i]"
    ];

    for (const sel of commonCloseTriggers) {
      const count = await page.locator(sel).count();
      if (count > 0) {
        await page.locator(sel).first().click({ timeout: 1000, force: true });
        await page.waitForTimeout(500);
        const recheck2 = await detectObstruction(page);
        if (!recheck2.hasObstruction) {
          console.log(`[ObstructionResolver] Dismissed via fallback selector: ${sel}`);
          return true;
        }
      }
    }

    console.log(`[ObstructionResolver] Obstruction persists after dismiss attempts.`);
    return false;
  } catch (err) {
    console.warn(`[ObstructionResolver] Failed to dismiss obstruction:`, err instanceof Error ? err.message : err);
    return false;
  }
}

/**
 * Scan and clear any visible obstructions, looping to handle chained modal popups.
 * Returns true if an obstruction was found and dismissed.
 */
export async function resolveObstructions(page: Page): Promise<boolean> {
  let clearedAny = false;
  let attempts = 0;

  while (attempts < 3) {
    const report = await detectObstruction(page);
    if (!report.hasObstruction) {
      break;
    }

    const dismissed = await dismissObstruction(page, report);
    if (dismissed) {
      clearedAny = true;
    } else {
      // Avoid infinite loop if we can't dismiss it
      break;
    }
    attempts++;
  }

  return clearedAny;
}
