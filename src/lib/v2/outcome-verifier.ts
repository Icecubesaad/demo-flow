import { Page } from "playwright";
import {
  RuntimeDecision,
  VerificationResult,
  RuntimeObservation,
  DemoStep,
} from "./types";
import { observeRuntimePage } from "./runtime-observation";

export interface TargetVerificationSnapshot {
  targetId: string;
  exists: boolean;
  focused: boolean;
  ariaExpanded: string | null;
  ariaSelected: string | null;
  checked: boolean | null;
  value: string | null;
  className: string;
  dataState: string | null;
  scrollTop: number;
}

/**
 * Verify that the action performed had the expected outcome.
 * Uses before/after evidence comparison to determine success and step progress.
 *
 * No longer marks no-op clicks as successful by default.
 */
export async function verifyActionOutcome(
  page: Page,
  decision: RuntimeDecision,
  previousObservation: RuntimeObservation,
  activeDemoStep?: DemoStep,
  timeoutMs: number = 1500,
  preActionTargetSnapshot?: TargetVerificationSnapshot,
): Promise<VerificationResult> {
  const startTime = Date.now();

  try {
    switch (decision.action) {
      case "click": {
        return await verifyClick(
          page,
          decision,
          previousObservation,
          activeDemoStep,
          startTime,
          timeoutMs,
          preActionTargetSnapshot,
        );
      }

      case "type":
      case "paste": {
        return await verifyType(
          page,
          decision,
          previousObservation,
          activeDemoStep,
          startTime,
          timeoutMs,
        );
      }

      case "clear": {
        return await verifyClear(page, decision, startTime, timeoutMs);
      }

      case "scroll": {
        return verifyScroll(
          previousObservation,
          page,
          decision,
          preActionTargetSnapshot,
        );
      }

      case "goBack": {
        return await verifyGoBack(
          page,
          previousObservation,
          startTime,
          timeoutMs,
        );
      }

      case "hover": {
        return await verifyHover(page, decision);
      }

      case "selectOption": {
        return await verifySelectOption(page, decision);
      }

      case "pressKey": {
        return await verifyPressKey(
          page,
          decision,
          previousObservation,
          startTime,
          timeoutMs,
        );
      }

      case "wait": {
        await page.waitForTimeout(300);
        return {
          success: true,
          reason: "Wait action completed",
          nextRecommendation: "continue",
          stepProgress: "stay",
        };
      }

      default:
        return {
          success: true,
          reason: `Action ${decision.action} executed`,
          nextRecommendation: "continue",
          stepProgress: "stay",
        };
    }
  } catch (err) {
    return {
      success: false,
      reason: `Outcome verification failed with error: ${err instanceof Error ? err.message : String(err)}`,
      nextRecommendation: "retry",
      stepProgress: "stay",
    };
  }
}

export async function captureTargetVerificationSnapshot(
  page: Page,
  targetId: string,
): Promise<TargetVerificationSnapshot | undefined> {
  const selector = selectorForTargetId(targetId);

  try {
    const locator = page.locator(selector).first();
    const count = await locator.count().catch(() => 0);
    if (count === 0) {
      return {
        targetId,
        exists: false,
        focused: false,
        ariaExpanded: null,
        ariaSelected: null,
        checked: null,
        value: null,
        className: "",
        dataState: null,
        scrollTop: 0,
      };
    }

    return await locator.evaluate((el, id) => {
      const htmlEl = el as HTMLElement;
      const inputLike = el as
        | HTMLInputElement
        | HTMLTextAreaElement
        | HTMLSelectElement;
      const isCheckable =
        el instanceof HTMLInputElement &&
        (el.type === "checkbox" || el.type === "radio");

      return {
        targetId: id,
        exists: true,
        focused: document.activeElement === el,
        ariaExpanded: el.getAttribute("aria-expanded"),
        ariaSelected: el.getAttribute("aria-selected"),
        checked: isCheckable ? (el as HTMLInputElement).checked : null,
        value:
          "value" in inputLike && typeof inputLike.value === "string"
            ? inputLike.value
            : null,
        className: htmlEl.className || "",
        dataState: el.getAttribute("data-state"),
        scrollTop: htmlEl.scrollTop || 0,
      };
    }, targetId);
  } catch {
    return undefined;
  }
}

// ─── Click Verification ─────────────────────────────────────────────

async function verifyClick(
  page: Page,
  decision: RuntimeDecision,
  previousObservation: RuntimeObservation,
  activeDemoStep: DemoStep | undefined,
  startTime: number,
  timeoutMs: number,
  preActionTargetSnapshot?: TargetVerificationSnapshot,
): Promise<VerificationResult> {
  const initialUrl = previousObservation.url;
  let urlChanged = false;

  // Poll for URL change
  while (Date.now() - startTime < timeoutMs) {
    if (page.url() !== initialUrl) {
      urlChanged = true;
      break;
    }
    await page.waitForTimeout(100);
  }

  if (urlChanged) {
    return {
      success: true,
      reason: `URL changed from ${initialUrl} to ${page.url()}`,
      nextRecommendation: "continue",
      stepProgress: shouldAdvance(page.url(), activeDemoStep)
        ? "advance"
        : "stay",
    };
  }

  // Wait for loaders to disappear
  const loaderSelectors =
    '.spinner, .loader, [aria-busy="true"], .loading, [id*="spinner"], [id*="loader"], [class*="spinner"], [class*="loader"]';
  let loaderVisible = await page
    .locator(loaderSelectors)
    .first()
    .isVisible()
    .catch(() => false);
  if (loaderVisible) {
    const loaderStart = Date.now();
    while (loaderVisible && Date.now() - loaderStart < 5000) {
      await page.waitForTimeout(200);
      loaderVisible = await page
        .locator(loaderSelectors)
        .first()
        .isVisible()
        .catch(() => false);
    }
    if (!loaderVisible) {
      return {
        success: true,
        reason: "Loader appeared and disappeared after click",
        nextRecommendation: "continue",
        stepProgress: "stay",
      };
    }
  }

  const expectedLower = decision.expectedOutcome.toLowerCase();

  // Check for streaming content
  if (expectedLower.includes("stream") || expectedLower.includes("generate")) {
    await page.waitForTimeout(2000);
    return {
      success: true,
      reason: "Streaming/generation action dispatched",
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  // Check for explicitly expected text (in quotes)
  const quotesMatch = decision.expectedOutcome.match(/["']([^"']+)["']/);
  if (quotesMatch && quotesMatch[1].length > 2) {
    const expectedText = quotesMatch[1];
    try {
      await page
        .locator(`text="${expectedText}"`)
        .first()
        .waitFor({ state: "visible", timeout: 1500 });
      return {
        success: true,
        reason: `Expected text "${expectedText}" became visible`,
        nextRecommendation: "continue",
        stepProgress: shouldAdvance(expectedText, activeDemoStep)
          ? "advance"
          : "stay",
      };
    } catch {
      // Fall through
    }
  }

  // Check for modals, dialogs, or dropdown menus appearing
  if (
    expectedLower.includes("modal") ||
    expectedLower.includes("dialog") ||
    expectedLower.includes("menu") ||
    expectedLower.includes("dropdown") ||
    expectedLower.includes("list")
  ) {
    const hasModalOrMenu = await page.evaluate(() => {
      const els = document.querySelectorAll(
        '[role="dialog"], [role="menu"], [role="listbox"], dialog, .modal, .dropdown',
      );
      for (const el of Array.from(els)) {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== "hidden" &&
          style.opacity !== "0"
        ) {
          return true;
        }
      }
      return false;
    });
    if (hasModalOrMenu) {
      return {
        success: true,
        reason: "New modal, menu, or dropdown became visible",
        nextRecommendation: "continue",
        stepProgress: "stay",
      };
    }
  }

  // ── Before/After evidence comparison ──
  await page.waitForTimeout(200);
  const afterObs = await observeRuntimePage(page, { includeScreenshot: false });

  const beforeTextSet = new Set(previousObservation.visibleText);
  const newTexts = afterObs.visibleText.filter((t) => !beforeTextSet.has(t));
  if (newTexts.length > 2) {
    return {
      success: true,
      reason: `Visible text changed: ${newTexts.length} new text segments appeared`,
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  const beforeIds = new Set(
    previousObservation.interactiveElements.map((e) => e.id),
  );
  const newElements = afterObs.interactiveElements.filter(
    (e) => !beforeIds.has(e.id),
  );
  if (newElements.length > 2) {
    return {
      success: true,
      reason: `Interactive element set changed: ${newElements.length} new elements appeared`,
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  const afterTargetSnapshot = decision.target?.id
    ? await captureTargetVerificationSnapshot(page, decision.target.id)
    : undefined;
  const targetSignals = collectTargetClickSignals(
    preActionTargetSnapshot,
    afterTargetSnapshot,
  );
  if (
    preActionTargetSnapshot?.exists &&
    afterTargetSnapshot &&
    !afterTargetSnapshot.exists &&
    (newTexts.length > 0 || newElements.length > 0)
  ) {
    targetSignals.push(
      "Target disappeared after click during a page transition",
    );
  }

  if (targetSignals.length > 0) {
    const signalSummary = targetSignals[0];
    return {
      success: true,
      reason: signalSummary,
      nextRecommendation: "continue",
      stepProgress: shouldAdvance(signalSummary, activeDemoStep)
        ? "advance"
        : "stay",
    };
  }

  if (
    expectedLower.includes("appear") ||
    expectedLower.includes("open") ||
    expectedLower.includes("show") ||
    expectedLower.includes("display") ||
    expectedLower.includes("navigate")
  ) {
    return {
      success: false,
      reason:
        "No observable change after click. Expected visible outcome was not detected.",
      nextRecommendation: "retry",
      stepProgress: "stay",
    };
  }

  const nextRecommendation = decision.confidence >= 0.5 ? "retry" : "replan";
  return {
    success: false,
    reason:
      "Click appears to have been a no-op. No visible change or target-state change was detected.",
    nextRecommendation,
    stepProgress: "stay",
  };
}

// ─── Type / Paste Verification ──────────────────────────────────────

async function verifyType(
  page: Page,
  decision: RuntimeDecision,
  _previousObservation: RuntimeObservation,
  _activeDemoStep: DemoStep | undefined,
  startTime: number,
  timeoutMs: number,
): Promise<VerificationResult> {
  if (!decision.target?.id) {
    return {
      success: true,
      reason: "Text typed/pasted onto active focused element",
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  const selector = selectorForTargetId(decision.target.id);
  let valueMatches = false;
  let lastValue = "";

  while (Date.now() - startTime < timeoutMs) {
    try {
      const val = await page
        .locator(selector)
        .first()
        .inputValue({ timeout: 500 });
      lastValue = val;
      if (decision.text && val.includes(decision.text)) {
        valueMatches = true;
        break;
      }
    } catch {
      try {
        const textContent = await page
          .locator(selector)
          .first()
          .textContent({ timeout: 500 });
        lastValue = textContent || "";
        if (decision.text && lastValue.includes(decision.text)) {
          valueMatches = true;
          break;
        }
      } catch {}
    }
    await page.waitForTimeout(100);
  }

  if (valueMatches) {
    return {
      success: true,
      reason: `Input field content matches expected text: "${decision.text}"`,
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  return {
    success: false,
    reason: `Input field does not contain expected text. Found: "${lastValue}", Expected: "${decision.text}"`,
    nextRecommendation: "retry",
    stepProgress: "stay",
  };
}

// ─── Clear Verification ─────────────────────────────────────────────

async function verifyClear(
  page: Page,
  decision: RuntimeDecision,
  startTime: number,
  timeoutMs: number,
): Promise<VerificationResult> {
  if (!decision.target?.id) {
    return {
      success: true,
      reason: "Clear action dispatched",
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  const selector = selectorForTargetId(decision.target.id);
  let valueCleared = false;

  while (Date.now() - startTime < timeoutMs) {
    try {
      const val = await page
        .locator(selector)
        .first()
        .inputValue({ timeout: 500 });
      if (val === "") {
        valueCleared = true;
        break;
      }
    } catch {
      valueCleared = true;
      break;
    }
    await page.waitForTimeout(100);
  }

  return valueCleared
    ? {
        success: true,
        reason: "Input field cleared successfully",
        nextRecommendation: "continue",
        stepProgress: "stay",
      }
    : {
        success: false,
        reason: "Input field was not cleared",
        nextRecommendation: "retry",
        stepProgress: "stay",
      };
}

// ─── Scroll Verification ────────────────────────────────────────────

async function verifyScroll(
  previousObservation: RuntimeObservation,
  page: Page,
  decision: RuntimeDecision,
  preActionTargetSnapshot?: TargetVerificationSnapshot,
): Promise<VerificationResult> {
  await page.waitForTimeout(300);

  if (decision.target?.id) {
    const afterTargetSnapshot = await captureTargetVerificationSnapshot(
      page,
      decision.target.id,
    );
    const previousScrollTop = preActionTargetSnapshot?.scrollTop ?? 0;
    const currentScrollTop =
      afterTargetSnapshot?.scrollTop ?? previousScrollTop;
    const containerDelta = Math.abs(currentScrollTop - previousScrollTop);

    if (afterTargetSnapshot?.exists && containerDelta > 5) {
      return {
        success: true,
        reason: `Scroll moved target container. ScrollTop: ${previousScrollTop} -> ${currentScrollTop} (delta=${containerDelta})`,
        nextRecommendation: "continue",
        stepProgress: "stay",
      };
    }

    const currentWindowY = await page.evaluate(() => window.scrollY);
    const windowDelta = Math.abs(
      currentWindowY - previousObservation.scrollState.y,
    );
    if (windowDelta > 5) {
      return {
        success: true,
        reason: `Scroll moved page viewport while targeting a container. Window ScrollY: ${previousObservation.scrollState.y} -> ${currentWindowY} (delta=${windowDelta})`,
        nextRecommendation: "continue",
        stepProgress: "stay",
      };
    }

    return {
      success: false,
      reason:
        afterTargetSnapshot?.exists === false
          ? "Scroll target container was no longer present and no page scroll progress occurred."
          : `Scroll did not move the target container. ScrollTop stayed at ${currentScrollTop}.`,
      nextRecommendation: "replan",
      stepProgress: "stay",
    };
  }

  const currentY = await page.evaluate(() => window.scrollY);
  const previousY = previousObservation.scrollState.y;
  const delta = Math.abs(currentY - previousY);

  if (delta > 5) {
    return {
      success: true,
      reason: `Scroll moved. Window ScrollY: ${previousY} -> ${currentY} (delta=${delta})`,
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  return {
    success: false,
    reason: `Scroll did not move. Window ScrollY stayed at ${currentY}.`,
    nextRecommendation: "replan",
    stepProgress: "stay",
  };
}

// ─── GoBack Verification ────────────────────────────────────────────

async function verifyGoBack(
  page: Page,
  previousObservation: RuntimeObservation,
  startTime: number,
  timeoutMs: number,
): Promise<VerificationResult> {
  const initialUrl = previousObservation.url;
  let urlChanged = false;

  while (Date.now() - startTime < timeoutMs) {
    if (page.url() !== initialUrl) {
      urlChanged = true;
      break;
    }
    await page.waitForTimeout(100);
  }

  return urlChanged
    ? {
        success: true,
        reason: `Navigated back. URL changed from ${initialUrl} to ${page.url()}`,
        nextRecommendation: "continue",
        stepProgress: "stay",
      }
    : {
        success: false,
        reason: `URL did not change after navigating back. Remaining at: ${page.url()}`,
        nextRecommendation: "replan",
        stepProgress: "stay",
      };
}

// ─── Hover Verification ─────────────────────────────────────────────

async function verifyHover(
  page: Page,
  decision: RuntimeDecision,
): Promise<VerificationResult> {
  await page.waitForTimeout(300);
  const expectedLower = decision.expectedOutcome.toLowerCase();

  if (
    expectedLower.includes("menu") ||
    expectedLower.includes("dropdown") ||
    expectedLower.includes("tooltip") ||
    expectedLower.includes("popup")
  ) {
    const appeared = await page.evaluate(() => {
      const els = document.querySelectorAll(
        '[role="menu"], [role="tooltip"], .tooltip, .dropdown-menu, [role="listbox"]',
      );
      for (const el of Array.from(els)) {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== "hidden" &&
          style.opacity !== "0"
        ) {
          return true;
        }
      }
      return false;
    });
    if (appeared) {
      return {
        success: true,
        reason: "Hover triggered expected menu/tooltip/popup",
        nextRecommendation: "continue",
        stepProgress: "stay",
      };
    }
    return {
      success: false,
      reason: "Expected menu/tooltip/popup did not appear after hover",
      nextRecommendation: "retry",
      stepProgress: "stay",
    };
  }

  return {
    success: true,
    reason: "Hover action completed (no specific UI change expected)",
    nextRecommendation: "continue",
    stepProgress: "stay",
  };
}

// ─── SelectOption Verification ──────────────────────────────────────

async function verifySelectOption(
  page: Page,
  decision: RuntimeDecision,
): Promise<VerificationResult> {
  if (!decision.target?.id || !decision.text) {
    return {
      success: true,
      reason: "SelectOption dispatched",
      nextRecommendation: "continue",
      stepProgress: "stay",
    };
  }

  const selector = selectorForTargetId(decision.target.id);
  await page.waitForTimeout(300);

  try {
    const tagName = await page
      .locator(selector)
      .first()
      .evaluate((el) => el.tagName.toLowerCase());
    if (tagName === "select") {
      const currentValue = await page
        .locator(selector)
        .first()
        .inputValue({ timeout: 500 });
      const selectedText = await page
        .locator(selector)
        .first()
        .evaluate((el) => {
          const select = el as HTMLSelectElement;
          return select.options[select.selectedIndex]?.text || "";
        });
      if (
        currentValue === decision.text ||
        selectedText.toLowerCase().includes(decision.text.toLowerCase())
      ) {
        return {
          success: true,
          reason: `Select option "${decision.text}" is now selected`,
          nextRecommendation: "continue",
          stepProgress: "stay",
        };
      }
      return {
        success: false,
        reason: `Select value is "${currentValue}" / "${selectedText}", expected "${decision.text}"`,
        nextRecommendation: "retry",
        stepProgress: "stay",
      };
    }

    return {
      success: false,
      reason:
        "Target is not a native <select>. Use click + option click for custom dropdowns.",
      nextRecommendation: "replan",
      stepProgress: "stay",
    };
  } catch {
    return {
      success: false,
      reason: "Could not verify select option state",
      nextRecommendation: "retry",
      stepProgress: "stay",
    };
  }
}

// ─── PressKey Verification ──────────────────────────────────────────

async function verifyPressKey(
  page: Page,
  decision: RuntimeDecision,
  previousObservation: RuntimeObservation,
  startTime: number,
  timeoutMs: number,
): Promise<VerificationResult> {
  const expectedLower = decision.expectedOutcome.toLowerCase();

  if (
    expectedLower.includes("submit") ||
    expectedLower.includes("search") ||
    expectedLower.includes("navigate") ||
    expectedLower.includes("open")
  ) {
    while (Date.now() - startTime < timeoutMs) {
      if (page.url() !== previousObservation.url) {
        return {
          success: true,
          reason: `Key press triggered navigation to ${page.url()}`,
          nextRecommendation: "continue",
          stepProgress: "advance",
        };
      }
      await page.waitForTimeout(100);
    }

    const afterObs = await observeRuntimePage(page, {
      includeScreenshot: false,
    });
    const beforeTextSet = new Set(previousObservation.visibleText);
    const newTexts = afterObs.visibleText.filter((t) => !beforeTextSet.has(t));
    if (newTexts.length > 2) {
      return {
        success: true,
        reason: `Key press produced ${newTexts.length} new visible text segments`,
        nextRecommendation: "continue",
        stepProgress: "stay",
      };
    }

    return {
      success: false,
      reason: "Key press did not produce expected navigation or content change",
      nextRecommendation: "retry",
      stepProgress: "stay",
    };
  }

  await page.waitForTimeout(300);
  return {
    success: true,
    reason: `pressKey action completed`,
    nextRecommendation: "continue",
    stepProgress: "stay",
  };
}

// ─── Helpers ────────────────────────────────────────────────────────

function selectorForTargetId(targetId: string): string {
  const safeId = targetId.replace(/["\\]/g, "\\$&");
  return `[data-v2-id="${safeId}"]`;
}

function collectTargetClickSignals(
  before?: TargetVerificationSnapshot,
  after?: TargetVerificationSnapshot,
): string[] {
  const signals: string[] = [];

  if (after?.exists && after.focused && !before?.focused) {
    signals.push("Target became focused after click");
  }

  if (before && after?.exists) {
    if (before.ariaExpanded !== after.ariaExpanded) {
      signals.push(
        `Target aria-expanded changed from ${before.ariaExpanded ?? "null"} to ${after.ariaExpanded ?? "null"}`,
      );
    }
    if (before.ariaSelected !== after.ariaSelected) {
      signals.push(
        `Target aria-selected changed from ${before.ariaSelected ?? "null"} to ${after.ariaSelected ?? "null"}`,
      );
    }
    if (before.checked !== after.checked) {
      signals.push(`Target checked state changed to ${String(after.checked)}`);
    }
    if ((before.value || "") !== (after.value || "")) {
      signals.push("Target value changed after click");
    }
    if (
      before.dataState !== after.dataState &&
      (before.dataState || after.dataState)
    ) {
      signals.push(
        `Target data-state changed from ${before.dataState ?? "null"} to ${after.dataState ?? "null"}`,
      );
    }
    if (hasMeaningfulClassChange(before.className, after.className)) {
      signals.push("Target class/state changed meaningfully after click");
    }
  }

  return signals;
}

function hasMeaningfulClassChange(
  beforeClass: string,
  afterClass: string,
): boolean {
  if (beforeClass === afterClass) {
    return false;
  }

  const beforeTokens = new Set(beforeClass.split(/\s+/).filter(Boolean));
  const afterTokens = new Set(afterClass.split(/\s+/).filter(Boolean));
  const changedTokens = [
    ...Array.from(afterTokens).filter((token) => !beforeTokens.has(token)),
    ...Array.from(beforeTokens).filter((token) => !afterTokens.has(token)),
  ];

  if (changedTokens.length === 0) {
    return false;
  }

  return changedTokens.some((token) =>
    /(active|open|opened|selected|expanded|collapsed|checked|visible|hidden|show|shown|focus|focused|disabled|enabled|current|pressed|loading|loaded)/i.test(
      token,
    ),
  );
}

/**
 * Determine if an action result suggests the current demo step should advance.
 * Uses the active DemoStep's expectedState and visualGoal as signals.
 */
function shouldAdvance(evidence: string, step?: DemoStep): boolean {
  if (!step) return false;
  const evidenceLower = evidence.toLowerCase();
  const targets = [step.expectedState, step.visualGoal, step.intent]
    .filter(Boolean)
    .map((s) => s!.toLowerCase());

  return targets.some((t) => {
    const words = t.split(/\s+/).filter((w) => w.length > 3);
    return words.some((w) => evidenceLower.includes(w));
  });
}
