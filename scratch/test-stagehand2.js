const { Stagehand } = require("@browserbasehq/stagehand");

async function main() {
  const s = new Stagehand({ env: "LOCAL", verbose: 0 });
  await s.init();

  const ctx = s.ctx;
  const pages = await ctx.pages();
  const page = pages[0];

  // Navigate first
  await page.goto("https://example.com", { waitUntil: "domcontentloaded" });
  console.log("Navigated to:", await page.url());

  // Try observe via stagehand
  try {
    const result = await s.observe("find the link that says 'More information'");
    console.log("observe result:", JSON.stringify(result, null, 2));
  } catch (e) {
    console.error("observe error:", e.message);
  }

  // Try act via stagehand
  try {
    const result = await s.act("click the link that says 'More information'");
    console.log("act result:", JSON.stringify(result, null, 2));
  } catch (e) {
    console.error("act error:", e.message);
  }

  console.log("Final URL:", await page.url());
  await s.close();
}

main().catch(console.error);
