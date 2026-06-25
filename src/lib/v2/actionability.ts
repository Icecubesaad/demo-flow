import { Page } from "playwright";
import { InteractiveNode } from "./types";

export interface ActionabilityReport {
  ok: boolean;
  reason?: string;
  details: {
    isAttached: boolean;
    isVisible: boolean;
    isEnabled: boolean;
    isCovered: boolean;
    isStable: boolean;
  };
}

/**
 * Perform precise actionability checks on a target selector in Playwright.
 * If layout changes or loading states make the element temporarily unavailable,
 * this function will retry periodically up to the timeout duration.
 */
export async function checkActionability(
  page: Page,
  targetNode: InteractiveNode,
  timeoutMs: number = 2000
): Promise<ActionabilityReport> {
  const startTime = Date.now();
  let lastReport: ActionabilityReport = {
    ok: false,
    reason: "Not evaluated",
    details: {
      isAttached: false,
      isVisible: false,
      isEnabled: false,
      isCovered: false,
      isStable: false,
    },
  };

  const originalSelector = `[data-v2-id="${targetNode.id}"]`;
  const selector = originalSelector;

  while (Date.now() - startTime < timeoutMs) {
    try {
      // 1. Check if attached
      let count = await page.locator(selector).count();
      
      // Semantic Re-grounding
      if (count === 0 && selector === originalSelector && targetNode.text) {
        const reGrounded = await page.evaluate((node) => {
          const els = Array.from(document.querySelectorAll('a, button, input, textarea, select, [role]'));
          for (const el of els) {
            const role = el.getAttribute("role") || el.tagName.toLowerCase();
            let text = (el.textContent || "").trim();
            if (el.tagName.toLowerCase() === "input" || el.tagName.toLowerCase() === "textarea") {
               text = (el as HTMLInputElement).value || (el as HTMLInputElement).placeholder || "";
            }
            if (role === node.role && text && text.includes(node.text) && node.text.length > 2) {
              el.setAttribute("data-v2-id", node.id);
              return true;
            }
          }
          return false;
        }, targetNode);

        if (reGrounded) {
          count = 1;
        }
      }

      if (count === 0) {
        lastReport = {
          ok: false,
          reason: `Element not found in DOM (stale target): [${targetNode.role}] "${targetNode.text}"`,
          details: { isAttached: false, isVisible: false, isEnabled: false, isCovered: false, isStable: false },
        };
        await page.waitForTimeout(100);
        continue;
      }

      const locator = page.locator(selector).first();

      // 1.5. Scroll into view
      try {
        await locator.scrollIntoViewIfNeeded({ timeout: 500 });
      } catch {
        // Might be impossible to scroll, we'll catch visibility issues below
      }

      // 2. Check basic Playwright visibility and enablement
      const isAttached = true;
      const isVisible = await locator.isVisible();
      const isEnabled = await locator.isEnabled();

      if (!isVisible) {
        lastReport = {
          ok: false,
          reason: "Element is in DOM but not visible on page",
          details: { isAttached, isVisible: false, isEnabled, isCovered: false, isStable: false },
        };
        await page.waitForTimeout(100);
        continue;
      }

      // 3. Stability check: check bounding box over 100ms
      const box1 = await locator.boundingBox();
      await page.waitForTimeout(100);
      const box2 = await locator.boundingBox();

      if (!box1 || !box2) {
        lastReport = {
          ok: false,
          reason: "Could not retrieve element bounding box",
          details: { isAttached, isVisible, isEnabled, isCovered: false, isStable: false },
        };
        continue;
      }

      const isStable =
        Math.abs(box1.x - box2.x) < 2 &&
        Math.abs(box1.y - box2.y) < 2 &&
        Math.abs(box1.width - box2.width) < 2 &&
        Math.abs(box1.height - box2.height) < 2;

      if (!isStable) {
        lastReport = {
          ok: false,
          reason: "Element is moving or undergoing layout shifts",
          details: { isAttached, isVisible, isEnabled, isCovered: false, isStable: false },
        };
        continue;
      }

      // 4. Covered check: check if center point is obscured in the browser context
      const isCoveredResult = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { isCovered: true, reason: "Element not found in DOM evaluate" };

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
          return { isCovered: true, reason: "Zero-size element rect" };
        }

        // Calculate center point of the element
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        // Find element at center point
        const topEl = document.elementFromPoint(cx, cy);
        if (!topEl) {
          return { isCovered: false }; // Offscreen or scrolled away, but not explicitly covered
        }

        // If top element is the element itself or is a child of the element, it's not covered
        const notCovered = el === topEl || el.contains(topEl);
        if (notCovered) {
          return { isCovered: false };
        }

        // Check if topEl is just a transparent overlay or layout helper
        const style = window.getComputedStyle(topEl);
        if (style.pointerEvents === "none" || parseFloat(style.opacity || "1") === 0) {
          return { isCovered: false };
        }

        // Modern UI frameworks (Radix, Headless UI, Vercel) wrap checkboxes/radios
        // with decorative <span>, <label>, <svg>, or <div> elements. These are NOT
        // real obstructions — clicks on them naturally propagate to the underlying control.
        const topTag = topEl.tagName.toLowerCase();
        const elTag = el.tagName.toLowerCase();
        const isFormControl = elTag === "input" || elTag === "select" || elTag === "textarea";
        const isDecorativeWrapper = ["span", "label", "svg", "path", "div", "i"].includes(topTag);

        if (isFormControl && isDecorativeWrapper) {
          // Check if the covering element is a sibling or closely related
          const shareParent = el.parentElement && el.parentElement.contains(topEl);
          if (shareParent) {
            return { isCovered: false };
          }
        }

        // Also allow if the covering element is a label FOR this element
        if (topTag === "label") {
          const labelFor = (topEl as HTMLLabelElement).htmlFor;
          if (labelFor && el.id === labelFor) {
            return { isCovered: false };
          }
          if (topEl.contains(el)) {
            return { isCovered: false };
          }
        }

        return {
          isCovered: true,
          topElementTag: topTag,
          topElementId: topEl.id,
          topElementClass: (topEl as HTMLElement).className,
        };
      }, selector);

      const isCovered = isCoveredResult.isCovered;

      if (isCovered) {
        const topDesc = isCoveredResult.topElementTag
          ? `${isCoveredResult.topElementTag}${isCoveredResult.topElementId ? `#${isCoveredResult.topElementId}` : ""}`
          : "another element";
        lastReport = {
          ok: false,
          reason: `OBSTRUCTION_DETECTED: Element is covered by <${topDesc}>.`,
          details: { isAttached, isVisible, isEnabled, isCovered: true, isStable },
        };
        await page.waitForTimeout(100);
        continue;
      }

      if (!isEnabled) {
        lastReport = {
          ok: false,
          reason: "Element is disabled",
          details: { isAttached, isVisible, isEnabled: false, isCovered, isStable },
        };
        await page.waitForTimeout(100);
        continue;
      }

      // Everything checks out!
      return {
        ok: true,
        details: { isAttached, isVisible, isEnabled, isCovered, isStable },
      };
    } catch (err) {
      lastReport = {
        ok: false,
        reason: `Error performing actionability check: ${err instanceof Error ? err.message : String(err)}`,
        details: { isAttached: false, isVisible: false, isEnabled: false, isCovered: false, isStable: false },
      };
      await page.waitForTimeout(100);
    }
  }

  return lastReport;
}
