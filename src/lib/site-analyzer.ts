import { chromium } from "playwright";

export interface SiteContext {
  url: string;
  title: string;
  headings: string[];
  primaryCTAs: string[];
  sections: string[];
  hasLoginForm: boolean;
  hasCookieBanner: boolean;
}

const VIEWPORT = { width: 1440, height: 900 };
const NAV_TIMEOUT_MS = 30_000;

/**
 * Pre-flight scan of the target URL: pulls real headings, CTAs, sections,
 * and flags so the LLM can ground its script in elements that actually
 * exist on the page.
 *
 * Failure-tolerant: returns a minimal SiteContext on any error so the
 * pipeline can still proceed.
 */
export async function analyzeSite(url: string): Promise<SiteContext> {
  const empty: SiteContext = {
    url,
    title: "",
    headings: [],
    primaryCTAs: [],
    sections: [],
    hasLoginForm: false,
    hasCookieBanner: false,
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();

    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
    } catch (err) {
      console.warn(`[SiteAnalyzer] Navigation failed for ${url}: ${err instanceof Error ? err.message : err}`);
      return empty;
    }

    await page.waitForTimeout(2000);

    const ctx = await page.evaluate(() => {
      const isVisible = (el: Element): boolean => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const style = window.getComputedStyle(el);
        return style.display !== "none" && style.visibility !== "hidden" && parseFloat(style.opacity) > 0;
      };

      const title = document.title || "";

      const headings = Array.from(document.querySelectorAll("h1, h2"))
        .filter(isVisible)
        .map((el) => (el.textContent || "").trim())
        .filter((t) => t.length > 0 && t.length < 200)
        .slice(0, 10);

      const ctaTexts = new Set<string>();
      const ctaEls = Array.from(document.querySelectorAll('a, button, [role="button"], [role="link"]'));
      for (const el of ctaEls) {
        if (!isVisible(el)) continue;
        const text = (el.textContent || "").trim();
        if (!text || text.length > 60) continue;
        ctaTexts.add(text);
        if (ctaTexts.size >= 20) break;
      }

      const sections = Array.from(document.querySelectorAll("section[id], section[aria-label], [role='region']"))
        .map((el) => el.getAttribute("id") || el.getAttribute("aria-label") || "")
        .filter((s) => s.length > 0 && s.length < 80)
        .slice(0, 15);

      const hasLoginForm = !!document.querySelector('input[type="password"]');

      // Cookie banner heuristic: any visible element with "accept"/"cookies"/"gdpr" text
      let hasCookieBanner = false;
      const bannerCandidates = Array.from(document.querySelectorAll("div, section, dialog, aside"));
      for (const el of bannerCandidates) {
        if (!isVisible(el)) continue;
        const text = (el.textContent || "").toLowerCase();
        if (text.length > 1000) continue;
        if (/(accept.*cookies|cookie.*policy|gdpr|we use cookies)/i.test(text)) {
          hasCookieBanner = true;
          break;
        }
      }

      return { title, headings, primaryCTAs: Array.from(ctaTexts), sections, hasLoginForm, hasCookieBanner };
    });

    return { url, ...ctx };
  } catch (err) {
    console.warn(`[SiteAnalyzer] Failed to analyze ${url}: ${err instanceof Error ? err.message : err}`);
    return empty;
  } finally {
    try {
      await browser?.close();
    } catch { }
  }
}

/**
 * Render the SiteContext as a prompt fragment to inject into the LLM.
 */
export function siteContextPromptFragment(ctx: SiteContext): string {
  const lines: string[] = [];
  if (ctx.title) lines.push(`- Title: ${ctx.title}`);
  if (ctx.headings.length) lines.push(`- Headings: ${ctx.headings.join(" | ")}`);
  if (ctx.primaryCTAs.length) lines.push(`- Visible CTAs: ${ctx.primaryCTAs.join(" | ")}`);
  if (ctx.sections.length) lines.push(`- Sections: ${ctx.sections.join(" | ")}`);
  if (ctx.hasLoginForm) lines.push("- Page has a login form (DO NOT use it unless the user explicitly mentioned logging in)");
  if (ctx.hasCookieBanner) lines.push("- Page has a cookie banner (will be auto-dismissed; do NOT generate a step to click it)");
  if (lines.length === 0) return "";
  return `Site context (real, observed on the page):\n${lines.join("\n")}\n\nGenerate steps using ONLY elements above. Never invent button names not listed.`;
}
