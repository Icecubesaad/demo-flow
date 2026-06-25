import { Page, Locator } from "playwright";
import { RuntimeObservation, InteractiveNode } from "./types";

/**
 * Resolves a target node from a given targetId and observation.
 */
export function resolveTargetFromObservation(
  observation: RuntimeObservation,
  targetId: string
): InteractiveNode | undefined {
  return observation.interactiveElements.find(node => node.id === targetId);
}

/**
 * Returns a Playwright Locator for a given stable node from the observation.
 * Uses the data-v2-id attribute injected during the observation phase.
 */
export function locatorForInteractiveNode(
  page: Page,
  node: InteractiveNode
): Locator {
  // Escape characters that could break CSS attribute selectors
  const safeId = node.id.replace(/["\\]/g, "\\$&");
  return page.locator(`[data-v2-id="${safeId}"]`);
}
