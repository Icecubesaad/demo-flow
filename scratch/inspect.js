const { chromium } = require("playwright");

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();
  
  console.log("Navigating to target page...");
  await page.goto("https://investor-mvp-three.vercel.app/search");
  await page.waitForTimeout(2000);
  
  // Dump input elements
  const inputs = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("input, textarea, button, select")).map(el => ({
      tag: el.tagName,
      name: el.getAttribute("name"),
      placeholder: el.getAttribute("placeholder"),
      text: el.textContent.trim(),
      className: el.className
    }));
  });
  console.log("Interactive elements:", JSON.stringify(inputs, null, 2));

  // Click the Investor Type dropdown button
  console.log("Clicking Investor Type dropdown...");
  await page.click(".custom-dropdown-toggle");
  await page.waitForTimeout(1000);

  // Take screenshot when dropdown is open
  await page.screenshot({ path: "scratch/dropdown_open.png" });
  console.log("Screenshot saved to scratch/dropdown_open.png");

  // Dump open dropdown options
  const options = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("*")).map(el => {
      const style = window.getComputedStyle(el);
      if (style.display !== "none" && el.textContent.trim()) {
        if (el.className.includes("option") || el.className.includes("item") || el.tagName === "LI") {
          return {
            tag: el.tagName,
            className: el.className,
            text: el.textContent.trim()
          };
        }
      }
      return null;
    }).filter(Boolean);
  });
  console.log("Dropdown options:", JSON.stringify(options, null, 2));

  await browser.close();
}

main().catch(console.error);
