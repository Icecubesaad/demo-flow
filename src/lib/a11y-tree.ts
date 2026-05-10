import type { Page } from "playwright";

// ─── Types ──────────────────────────────────────────────────────────

export interface A11yNode {
  ref: string;
  role: string;
  name: string;
  bbox: { x: number; y: number; width: number; height: number };
  visible: boolean;
}

// ─── Tree extraction ───────────────────────────────────────────────

/**
 * Walk the live DOM and return a flat list of interactive elements
 * with names and bounding boxes. Avoids vision API calls entirely.
 */
export async function getAccessibilityTree(page: Page): Promise<A11yNode[]> {
  return page.evaluate(() => {
    const SEL =
      "a, button, input, textarea, select, [role='button'], [role='link'], [role='textbox'], [role='tab'], h1, h2, h3";

    const isVisuallyVisible = (el: Element): boolean => {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) return false;
      return true;
    };

    return Array.from(document.querySelectorAll(SEL))
      .map((el, i) => {
        const html = el as HTMLElement;
        if (!isVisuallyVisible(html)) return null;
        const r = html.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;

        const aria = html.getAttribute("aria-label");
        const placeholder = (html as HTMLInputElement).placeholder;
        const text = (html.textContent || "").trim().slice(0, 100);
        const name = aria || placeholder || text || "";
        if (!name) return null;

        return {
          ref: `e${i}`,
          role: (html.getAttribute("role") || html.tagName).toLowerCase(),
          name,
          bbox: {
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
          },
          visible: r.top < window.innerHeight && r.bottom > 0,
        };
      })
      .filter((n): n is A11yNode => n !== null);
  });
}

// ─── Matching ──────────────────────────────────────────────────────

/**
 * Tokenize a string into lowercase words >1 char.
 */
function tokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1)
  );
}

/**
 * Jaccard similarity between two token sets.
 */
function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Score how well a node's name matches a description.
 * Returns 0..1.
 */
function scoreNode(description: string, node: A11yNode): number {
  if (!node.name) return 0;
  const desc = description.toLowerCase().trim();
  const name = node.name.toLowerCase().trim();

  // Exact match
  if (name === desc) return 1.0;

  // Substring matches (only meaningful for names >3 chars)
  if (name.length > 3 && desc.includes(name)) return 0.85;
  if (desc.length > 3 && name.includes(desc)) return 0.8;

  // Token Jaccard
  const j = jaccard(tokens(desc), tokens(name));
  return j;
}

/**
 * Find the best-matching a11y node for the given description.
 * Returns null if no node scores above the confidence threshold (0.7).
 *
 * Visible (in-viewport) matches are preferred over off-screen ones at
 * the same score.
 */
export function matchA11yNode(
  description: string,
  nodes: A11yNode[]
): A11yNode | null {
  let best: A11yNode | null = null;
  let bestScore = 0;

  for (const node of nodes) {
    const score = scoreNode(description, node);
    // Slight preference for visible nodes (additive, never crosses threshold alone)
    const adjusted = score + (node.visible ? 0.05 : 0);
    if (adjusted > bestScore) {
      bestScore = adjusted;
      best = node;
    }
  }

  return bestScore >= 0.7 ? best : null;
}
