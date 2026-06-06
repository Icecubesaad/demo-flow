import { spawn } from "child_process";
import path from "path";

export interface SiteContext {
  url: string;
  title: string;
  headings: string[];
  primaryCTAs: string[];
  sections: string[];
  hasLoginForm: boolean;
  hasCookieBanner: boolean;
}

const WORKER_SCRIPT = path.join(process.cwd(), "src", "lib", "site-analyzer-worker.cjs");
const ANALYZE_TIMEOUT_MS = 45_000;

/**
 * Pre-flight scan of the target URL: pulls real headings, CTAs, sections,
 * and flags so the LLM can ground its script in elements that actually
 * exist on the page.
 *
 * Spawns a separate Node.js process to avoid Next.js/Turbopack
 * interfering with Playwright's native modules.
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

  try {
    console.log(`[SiteAnalyzer] Spawning worker for ${url}...`);
    const result = await new Promise<SiteContext>((resolve, reject) => {
      const child = spawn(process.execPath, [WORKER_SCRIPT, url], {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });

      const timeout = setTimeout(() => {
        child.kill();
        reject(new Error(`Site analysis timed out after ${ANALYZE_TIMEOUT_MS}ms`));
      }, ANALYZE_TIMEOUT_MS);

      let stdout = "";
      let stderr = "";

      child.stdout.on("data", (data: Buffer) => {
        stdout += data.toString();
      });

      child.stderr.on("data", (data: Buffer) => {
        stderr += data.toString();
      });

      child.on("close", (code) => {
        clearTimeout(timeout);
        if (code !== 0) {
          const errMsg = stderr.trim() || `Worker exited with code ${code}`;
          console.warn(`[SiteAnalyzer] Worker failed: ${errMsg}`);
          resolve(empty);
          return;
        }
        try {
          // Worker outputs a single JSON line to stdout
          const jsonLine = stdout.trim().split("\n").pop()!;
          const parsed = JSON.parse(jsonLine) as SiteContext;
          resolve(parsed);
        } catch (err) {
          console.warn(`[SiteAnalyzer] Failed to parse worker output: ${err instanceof Error ? err.message : err}`);
          resolve(empty);
        }
      });

      child.on("error", (err) => {
        clearTimeout(timeout);
        console.warn(`[SiteAnalyzer] Worker spawn error: ${err.message}`);
        resolve(empty);
      });
    });

    console.log(`[SiteAnalyzer] Worker complete: title="${result.title}", ${result.headings.length} headings, ${result.primaryCTAs.length} CTAs`);
    return result;
  } catch (err) {
    console.warn(`[SiteAnalyzer] Failed to analyze ${url}: ${err instanceof Error ? err.message : err}`);
    return empty;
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
