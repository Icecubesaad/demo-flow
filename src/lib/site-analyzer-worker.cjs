/**
 * Standalone site analyzer script — spawned as a child process by
 * site-analyzer.ts to avoid Next.js/Turbopack interfering with
 * Playwright's native modules.
 *
 * Usage: node src/lib/site-analyzer-worker.mjs <url>
 * Outputs: single line of JSON to stdout
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { chromium } = require("playwright");

const url = process.argv[2];
if (!url) {
  process.stderr.write("Usage: node site-analyzer-worker.mjs <url>\n");
  process.exit(1);
}

const VIEWPORT = { width: 1440, height: 900 };
const NAV_TIMEOUT_MS = 30_000;

async function run() {
  const empty = {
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
      process.stderr.write(`[SiteAnalyzer] Navigation failed: ${err.message}\n`);
      process.stdout.write(JSON.stringify(empty) + "\n");
      return;
    }

    await page.waitForTimeout(2000);

    const ctx = await page.evaluate(() => {
      const isVisible = (el) => {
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

      const ctaTexts = new Set();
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

    process.stdout.write(JSON.stringify({ url, ...ctx }) + "\n");
  } catch (err) {
    process.stderr.write(`[SiteAnalyzer] Failed: ${err.message}\n`);
    process.stdout.write(JSON.stringify(empty) + "\n");
  } finally {
    try { await browser?.close(); } catch {}
  }
}

run().then(() => process.exit(0)).catch((e) => {
  process.stderr.write(`[SiteAnalyzer] Fatal: ${e.message}\n`);
  process.exit(1);
});
