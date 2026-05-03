#!/usr/bin env node
/**
 * Helper script to capture Playwright storageState for authenticated sites.
 *
 * Usage:
 *   node scripts/capture-auth.mjs https://app.example.com output.json
 *
 * This opens a visible Chromium window. Log in manually, then press Ctrl+C
 * in the terminal. The script saves the browser state (cookies + localStorage)
 * to the output file as a Playwright StorageState JSON.
 *
 * Then paste that JSON into the DemoFlow dashboard's "StorageState" field.
 */
import { chromium } from "playwright";
import { writeFileSync } from "fs";

const url = process.argv[2];
const outputPath = process.argv[3] || "storage-state.json";

if (!url) {
  console.error("Usage: node scripts/capture-auth.mjs <url> [output.json]");
  process.exit(1);
}

console.log(`Opening ${url} — log in, then press Ctrl+C to save state.\n`);

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();
await page.goto(url, { waitUntil: "domcontentloaded" });

// Keep alive until user presses Ctrl+C
await new Promise((resolve) => {
  process.on("SIGINT", async () => {
    console.log("\nSaving storage state...");
    const state = await context.storageState();
    writeFileSync(outputPath, JSON.stringify(state, null, 2));
    console.log(`Saved to ${outputPath}`);
    await browser.close();
    resolve();
  });
});
