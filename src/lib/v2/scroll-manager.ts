import { Page } from "playwright";

export interface ScrollReport {
  scrolled: boolean;
  isDeadEnd: boolean;
  coordinates: { x: number; y: number };
}

/**
 * Perform scroll actions on either the main viewport or a target container element.
 * Evaluates scroll boundaries to detect dead-ends, preventing infinite scroll loops.
 */
export async function scrollPage(
  page: Page,
  direction: "up" | "down",
  selector?: string
): Promise<ScrollReport> {
  console.log(`[ScrollManager] Dispatching scroll ${direction}${selector ? ` in container "${selector}"` : ""}`);

  try {
    if (selector) {
      // 1. Container Scroll
      const loc = page.locator(selector).first();
      const count = await loc.count();
      if (count === 0) {
        return { scrolled: false, isDeadEnd: true, coordinates: { x: 0, y: 0 } };
      }

      // Check scroll boundary inside the container
      const scrollCoords = await page.evaluate(({sel, dir}) => {
        const el = document.querySelector(sel);
        if (!el) return { scrolled: false, isDeadEnd: true, x: 0, y: 0 };

        const beforeY = el.scrollTop;
        const amount = dir === "up" ? -300 : 300;
        
        // Prevent setting scrollTop below 0 or above scrollHeight manually since it might wrap in some buggy browsers,
        // though browser naturally caps it.
        el.scrollTop += amount;
        
        // Wait briefly for layout
        const afterY = el.scrollTop;
        const reachedEnd = Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight - 5;
        const reachedTop = el.scrollTop <= 5;

        return {
          scrolled: Math.abs(afterY - beforeY) > 5,
          isDeadEnd: (dir === "down" && reachedEnd && afterY >= beforeY) || (dir === "up" && reachedTop && afterY <= beforeY),
          x: el.scrollLeft,
          y: el.scrollTop,
        };
      }, { sel: selector, dir: direction });

      return {
        scrolled: scrollCoords.scrolled,
        isDeadEnd: scrollCoords.isDeadEnd,
        coordinates: { x: scrollCoords.x, y: scrollCoords.y },
      };
    } else {
      // 2. Window Viewport Scroll
      const beforeCoords = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
      const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      const clientHeight = await page.evaluate(() => window.innerHeight);

      const amount = direction === "up" ? -400 : 400;
      await page.mouse.wheel(0, amount);
      await page.waitForTimeout(300); // Allow scroll transition to finish

      const afterCoords = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));

      const scrolled = Math.abs(afterCoords.y - beforeCoords.y) > 5;
      const isDeadEnd =
        !scrolled ||
        (direction === "down" && afterCoords.y + clientHeight >= scrollHeight - 10) ||
        (direction === "up" && afterCoords.y <= 10);

      return {
        scrolled,
        isDeadEnd,
        coordinates: afterCoords,
      };
    }
  } catch (err) {
    console.warn(`[ScrollManager] Scroll operation failed:`, err instanceof Error ? err.message : err);
    return { scrolled: false, isDeadEnd: true, coordinates: { x: 0, y: 0 } };
  }
}

/**
 * Safely scrolls a target element into view if needed, ensuring it's positioned
 * within readable viewport bounds.
 */
export async function scrollElementIntoView(page: Page, selector: string): Promise<boolean> {
  try {
    const loc = page.locator(selector).first();
    const count = await loc.count();
    if (count > 0) {
      await loc.scrollIntoViewIfNeeded({ timeout: 2000 });
      await page.waitForTimeout(200);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
