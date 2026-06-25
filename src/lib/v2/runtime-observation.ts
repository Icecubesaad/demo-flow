import { Page } from "playwright";
import { 
  RuntimeObservation, 
  InteractiveNode, 
  A11yNode, 
  ScrollState, 
  PageState, 
  ActionRecord,
  DemoStep
} from "./types";
import { injectSomOverlay, removeSomOverlay } from "./som-overlay";

export interface ObservationContext {
  recentActions?: ActionRecord[];
  activeDemoStep: DemoStep;
  /** Set true to capture a page screenshot. Default false to save time. */
  includeScreenshot?: boolean;
}

/**
 * Capture a complete visual and structural observation frame of the live page.
 * Uses a single string-based Playwright evaluation to prevent transpilers/bundlers
 * from injecting name-wrappers (such as __name) that trigger browser ReferenceErrors.
 */
export async function observeRuntimePage(
  page: Page,
  context?: ObservationContext
): Promise<RuntimeObservation> {
  const currentUrl = page.url();

  // 1. Consolidate accessibility tree, scroll state, interactive elements and states in a single string evaluation
  let domMetrics: Record<string, unknown> | null = null;
  try {
    domMetrics = await page.evaluate(`(() => {
      // Helper: get absolute XPath
      const getXPath = (element) => {
        if (element.id) return '//*[@id="' + element.id + '"]';
        const paths = [];
        let current = element;
        while (current && current.nodeType === Node.ELEMENT_NODE) {
          let index = 0;
          let sibling = current.previousSibling;
          while (sibling) {
            if (sibling.nodeType === Node.DOCUMENT_TYPE_NODE) {
              sibling = sibling.previousSibling;
              continue;
            }
            if (sibling.nodeName === current.nodeName) {
              index++;
            }
            sibling = sibling.previousSibling;
          }
          const tagName = current.nodeName.toLowerCase();
          const pathIndex = index > 0 ? '[' + (index + 1) + ']' : "";
          paths.unshift(tagName + pathIndex);
          current = current.parentElement;
        }
        return paths.length ? '/' + paths.join('/') : "";
      };

      // Helper: check visual visibility
      const isVisuallyVisible = (el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) return false;
        
        // Check if covered by viewport bounds
        if (rect.bottom < 0 || rect.right < 0 || rect.top > window.innerHeight || rect.left > window.innerWidth) {
          return false;
        }
        return true;
      };

      // Extract scroll boundaries
      const scrollState = {
        x: Math.round(window.scrollX || window.pageXOffset),
        y: Math.round(window.scrollY || window.pageYOffset),
        scrollHeight: Math.round(document.documentElement.scrollHeight),
        scrollWidth: Math.round(document.documentElement.scrollWidth),
        clientHeight: Math.round(document.documentElement.clientHeight),
        clientWidth: Math.round(document.documentElement.clientWidth)
      };

      window.__v2NodeCounter = window.__v2NodeCounter || 0;
      const interactiveElements = [];
      const selectors = 'a, button, input, textarea, select, [role="button"], [role="link"], [role="tab"], [role="option"], [role="menuitem"], [onclick]';
      const nodes = document.querySelectorAll(selectors);

      nodes.forEach((node, i) => {
        const el = node;
        if (!isVisuallyVisible(el)) return;

        // Strict Redacting: Do not log or serialize sensitive password/token text or hidden fields
        const typeAttr = (el.getAttribute("type") || "").toLowerCase();
        const idAttr = (el.getAttribute("id") || "").toLowerCase();
        const nameAttr = (el.getAttribute("name") || "").toLowerCase();
        const classAttr = (el.className || "").toLowerCase();

        const isSensitiveField = 
          typeAttr === "password" || 
          typeAttr === "hidden" ||
          idAttr.includes("password") ||
          idAttr.includes("token") ||
          nameAttr.includes("password") ||
          nameAttr.includes("token") ||
          classAttr.includes("password") ||
          classAttr.includes("token");

        if (isSensitiveField) {
          return; // Skip sensitive fields completely to ensure they are never serialized or logged
        }

        const rect = el.getBoundingClientRect();
        const role = el.getAttribute("role") || el.tagName.toLowerCase();
        
        let text = (el.textContent || "").trim();
        if (el.tagName.toLowerCase() === "input" || el.tagName.toLowerCase() === "textarea") {
          text = el.value || el.placeholder || "";
        }

        // Cap text properties to avoid massive logs
        text = text.slice(0, 100);

        let v2Id = el.getAttribute("data-v2-id");
        if (!v2Id) {
          window.__v2NodeCounter++;
          v2Id = "v2-node-" + window.__v2NodeCounter;
          el.setAttribute("data-v2-id", v2Id);
        }

        const id = el.id ? '#' + el.id : "";
        const selector = id || getXPath(el);

        interactiveElements.push({
          id: v2Id,
          role: role,
          text: text,
          selector: selector,
          boundingBox: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height)
          },
          isVisible: true,
          isEnabled: !el.disabled
        });
      });

      // Extract visible text (keep compact)
      const visibleText = [];
      const textWalk = (el) => {
        if (el.nodeType === Node.TEXT_NODE) {
          const t = (el.textContent || "").trim();
          if (t.length > 2 && t.length < 150) {
            visibleText.push(t);
          }
        } else if (el.nodeType === Node.ELEMENT_NODE) {
          const htmlEl = el;
          const style = window.getComputedStyle(htmlEl);
          if (style.display !== "none" && style.visibility !== "hidden") {
            htmlEl.childNodes.forEach(textWalk);
          }
        }
      };
      
      document.body.childNodes.forEach(textWalk);

      // Detect modal structures
      const hasModal = !!document.querySelector(
        'dialog, [role="dialog"], [class*="modal"], [class*="overlay"], [class*="dialog"]'
      );

      // Detect active spinner/loading indicators
      // IMPORTANT: Do NOT use [class*="loader"] or [class*="spinner"] — these substring-match
      // Next.js image optimization classes that are permanently visible on the page.
      const isLoading = 
        document.readyState !== "complete" ||
        !!document.querySelector(
          '.spinner, .loader, [aria-busy="true"], .loading, [role="progressbar"], [data-loading="true"]'
        );

      // Build accessibility tree nodes directly
      const a11ySummary = [];
      const a11ySelectors = "a, button, input, textarea, select, [role='button'], [role='link'], [role='textbox'], [role='tab'], h1, h2, h3";
      document.querySelectorAll(a11ySelectors).forEach((el, i) => {
        if (!isVisuallyVisible(el)) return;
        const rect = el.getBoundingClientRect();
        const aria = el.getAttribute("aria-label");
        const placeholder = el.placeholder || "";
        const text = (el.textContent || "").trim().slice(0, 100);
        const name = aria || placeholder || text || "";
        if (!name) return;

        a11ySummary.push({
          role: (el.getAttribute("role") || el.tagName).toLowerCase(),
          name: name,
          description: 'Element reference: e' + i
        });
      });

      const domGeometry = {
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight,
        documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight
      };

      let hasCrossOriginsIframes = false;
      try {
        if (window.frames.length > 0) {
           for (let i = 0; i < window.frames.length; i++) {
             try {
                // Accessing cross origin iframe will throw
                const doc = window.frames[i].document;
             } catch (e) {
                hasCrossOriginsIframes = true;
                break;
             }
           }
        }
      } catch (e) {}

      return {
        domGeometry,
        hasCrossOriginsIframes,
        scrollState,
        interactiveElements: interactiveElements.slice(0, 100), // Capped at 100
        visibleText: visibleText.slice(0, 100), // Capped at 100
        a11ySummary: a11ySummary.slice(0, 100), // Capped at 100
        hasModal,
        isLoading
      };
    })()`);
  } catch (err) {
    console.warn("[Observation V2] DOM string evaluation failed:", err instanceof Error ? err.message : err);
  }

  // Define fallback states if DOM evaluation fails
  const scrollState: ScrollState = (domMetrics?.scrollState as ScrollState) || {
    x: 0,
    y: 0,
    scrollHeight: 0,
    scrollWidth: 0,
    clientHeight: 0,
    clientWidth: 0
  };

  const interactiveElements: InteractiveNode[] = (domMetrics?.interactiveElements as InteractiveNode[]) || [];
  const visibleText: string[] = (domMetrics?.visibleText as string[]) || [];
  const a11ySummary: A11yNode[] = (domMetrics?.a11ySummary as A11yNode[]) || [];

  // 2. Capture visual screenshot with Set-of-Mark overlays if explicitly requested
  let screenshotBuffer: Buffer | undefined;
  if (context?.includeScreenshot) {
    try {
      if (interactiveElements.length > 0) {
        await injectSomOverlay(page, interactiveElements);
      }
      
      screenshotBuffer = await page.screenshot({
        type: "jpeg",
        quality: 60
      });
      
      if (interactiveElements.length > 0) {
        await removeSomOverlay(page);
      }
    } catch (err) {
      console.warn("[Observation V2] Failed to take page screenshot:", err instanceof Error ? err.message : err);
      try { await removeSomOverlay(page); } catch {} // fallback cleanup
    }
  }
  
  const pageState: PageState = {
    isLoading: (domMetrics?.isLoading as boolean) || false,
    isStreaming: false, // will be evaluated by decision sensors later
    hasModal: (domMetrics?.hasModal as boolean) || false,
    routeChanging: false,
    hasCrossOriginsIframes: (domMetrics?.hasCrossOriginsIframes as boolean) || false
  };

  return {
    url: currentUrl,
    screenshot: screenshotBuffer,
    interactiveElements,
    visibleText,
    a11ySummary,
    domGeometry: domMetrics?.domGeometry as { windowWidth: number; windowHeight: number; documentWidth: number; documentHeight: number } | undefined,
    scrollState,
    pageState,
    recentActions: context?.recentActions || [],
    activeDemoStep: context?.activeDemoStep || { id: "unknown", intent: "Unknown step", visualGoal: "Unknown goal" }
  };
}
