const { Stagehand } = require("@browserbasehq/stagehand");

async function main() {
  const s = new Stagehand({ env: "LOCAL", verbose: 0 });
  await s.init();

  const ctx = s.ctx;
  const pages = await ctx.pages();
  const page = pages[0];

  console.log("stagehand.act:", typeof s.act);
  console.log("stagehand.observe:", typeof s.observe);
  console.log("stagehand.page:", typeof s.page);

  // Get public method names
  const proto = Object.getPrototypeOf(s);
  const methods = Object.getOwnPropertyNames(proto).filter(
    (k) => typeof s[k] === "function" && !k.startsWith("_")
  );
  console.log("stagehand public methods:", methods);

  // Check page prototype for act/observe
  const pageProto = Object.getPrototypeOf(page);
  const pageMethods = Object.getOwnPropertyNames(pageProto).filter(
    (k) => typeof page[k] === "function"
  );
  console.log(
    "page has act:",
    pageMethods.includes("act"),
    "observe:",
    pageMethods.includes("observe")
  );

  await s.close();
}

main().catch(console.error);
