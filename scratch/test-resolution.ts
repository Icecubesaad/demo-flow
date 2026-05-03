/**
 * Quick test: just test element resolution on the live page (no LLM calls).
 * Run: npx tsx test-resolution.ts
 */
import { chromium } from "playwright";

const URL = "https://openllm-studio.vercel.app";

const TARGETS = [
  "Sign in button",
  "Join your team button",
  "email input field",
  "password input field",
  "Sign up button",
  "Download for Windows button",
  "Download Free button",
  "Download for Free button",
];

function stripDesc(desc: string): string {
  return desc.replace(/\s+(button|field|link|input|tab|menu|section|area|element)s?(\s+(button|field|link|input|tab|menu|section|area|element)s?)*$/i, "").trim();
}

async function main() {
  console.log("=== Element Resolution Test ===\n");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.waitForTimeout(2000);
  console.log(`Page loaded: ${URL}\n`);

  // Show page elements
  const elements = await page.evaluate(() => {
    const result: any[] = [];
    const selectors = 'a, button, input, textarea, select, [role="button"], [role="link"]';
    document.querySelectorAll(selectors).forEach((el) => {
      const htmlEl = el as HTMLElement;
      const tag = htmlEl.tagName.toLowerCase();
      const text = (htmlEl.textContent || '').trim().slice(0, 60);
      const ariaLabel = htmlEl.getAttribute('aria-label') || '';
      const name = htmlEl.getAttribute('name') || '';
      const placeholder = htmlEl.getAttribute('placeholder') || '';
      const href = htmlEl.getAttribute('href') || '';
      const type = htmlEl.getAttribute('type') || '';
      if (text || ariaLabel || placeholder || name) {
        result.push({ tag, text, ariaLabel, name, placeholder, href, type });
      }
    });
    return result;
  });
  console.log(`Found ${elements.length} interactive elements:`);
  elements.forEach((el: any) => {
    console.log(`  <${el.tag}> "${el.text}"${el.type ? ` type=${el.type}` : ""}${el.placeholder ? ` placeholder="${el.placeholder}"` : ""}${el.href ? ` href=${el.href}` : ""}`);
  });

  console.log(`\n--- Testing resolution ---\n`);

  for (const target of TARGETS) {
    const stripped = stripDesc(target);
    console.log(`Target: "${target}" → stripped: "${stripped}"`);

    let found = false;

    // Try getByRole
    for (const role of ["button", "link", "textbox", "searchbox"]) {
      try {
        const loc = page.getByRole(role as any, { name: stripped });
        const count = await loc.count();
        if (count > 0) {
          const box = await loc.first().boundingBox();
          console.log(`  ✅ getByRole(${role}, { name: "${stripped}" }) → ${count} match(es) at (${Math.round(box?.x || 0)}, ${Math.round(box?.y || 0)})`);
          found = true;
          break;
        }
      } catch {}
    }

    if (!found) {
      // Try getByText exact
      try {
        const loc = page.getByText(stripped, { exact: true });
        const count = await loc.count();
        if (count > 0) {
          const box = await loc.first().boundingBox();
          console.log(`  ✅ getByText(exact, "${stripped}") → ${count} match(es)`);
          found = true;
        }
      } catch {}
    }

    if (!found) {
      // Try getByText partial
      try {
        const loc = page.getByText(stripped);
        const count = await loc.count();
        if (count > 0) {
          const box = await loc.first().boundingBox();
          console.log(`  ✅ getByText(partial, "${stripped}") → ${count} match(es)`);
          found = true;
        }
      } catch {}
    }

    if (!found) {
      console.log(`  ❌ NOT FOUND`);
    }
    console.log("");
  }

  // Now test: click Sign in, then check for email/password fields
  console.log(`--- After clicking "Sign in" ---\n`);
  const signInLoc = page.getByRole("button", { name: "Sign in" });
  await signInLoc.click();
  await page.waitForTimeout(2000);

  const afterElements = await page.evaluate(() => {
    const result: any[] = [];
    const selectors = 'a, button, input, textarea, select, [role="button"], [role="link"], label';
    document.querySelectorAll(selectors).forEach((el) => {
      const htmlEl = el as HTMLElement;
      const tag = htmlEl.tagName.toLowerCase();
      const text = (htmlEl.textContent || '').trim().slice(0, 60);
      const ariaLabel = htmlEl.getAttribute('aria-label') || '';
      const name = htmlEl.getAttribute('name') || '';
      const placeholder = htmlEl.getAttribute('placeholder') || '';
      const type = htmlEl.getAttribute('type') || '';
      if (text || ariaLabel || placeholder || name) {
        result.push({ tag, text, ariaLabel, name, placeholder, type });
      }
    });
    return result;
  });
  console.log(`Found ${afterElements.length} interactive elements after Sign in click:`);
  afterElements.forEach((el: any) => {
    console.log(`  <${el.tag}> "${el.text}"${el.type ? ` type=${el.type}` : ""}${el.placeholder ? ` placeholder="${el.placeholder}"` : ""}${el.name ? ` name=${el.name}` : ""}`);
  });

  // Test email/password resolution
  for (const target of ["email input field", "password input field", "Sign up button", "Join your team button"]) {
    const stripped = stripDesc(target);
    console.log(`\nTarget: "${target}" → stripped: "${stripped}"`);

    let found = false;
    for (const role of ["button", "link", "textbox", "searchbox"]) {
      try {
        const loc = page.getByRole(role as any, { name: stripped });
        const count = await loc.count();
        if (count > 0) {
          console.log(`  ✅ getByRole(${role}, { name: "${stripped}" }) → ${count} match(es)`);
          found = true;
          break;
        }
      } catch {}
    }

    if (!found) {
      // Try getByLabel
      try {
        const loc = page.getByLabel(stripped);
        const count = await loc.count();
        if (count > 0) {
          console.log(`  ✅ getByLabel("${stripped}") → ${count} match(es)`);
          found = true;
        }
      } catch {}
    }

    if (!found) {
      // Try getByPlaceholder
      try {
        const loc = page.getByPlaceholder(stripped);
        const count = await loc.count();
        if (count > 0) {
          console.log(`  ✅ getByPlaceholder("${stripped}") → ${count} match(es)`);
          found = true;
        }
      } catch {}
    }

    if (!found) {
      try {
        const loc = page.getByText(stripped);
        const count = await loc.count();
        if (count > 0) {
          console.log(`  ✅ getByText("${stripped}") → ${count} match(es)`);
          found = true;
        }
      } catch {}
    }

    if (!found) {
      console.log(`  ❌ NOT FOUND`);
    }
  }

  await context.close();
  await browser.close();
  console.log("\n=== Test complete ===");
}

main().catch(console.error);
