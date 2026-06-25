import { Page } from "playwright";
import { InteractiveNode } from "./types";

/**
 * Injects a Set-of-Mark (SoM) overlay into the page.
 * It draws brightly colored bounding boxes and numbered tags
 * over every interactive element so the Vision model can
 * explicitly target them by ID without guessing pixels.
 */
export async function injectSomOverlay(page: Page, elements: InteractiveNode[]): Promise<void> {
  await page.evaluate((nodes) => {
    // Clean up any existing overlay
    const existing = document.getElementById("demoflow-som-overlay-container");
    if (existing) existing.remove();

    const container = document.createElement("div");
    container.id = "demoflow-som-overlay-container";
    container.style.position = "fixed";
    // We must use page/fixed coords to match getBoundingClientRect
    container.style.top = "0";
    container.style.left = "0";
    container.style.width = "100%";
    container.style.height = "100%";
    container.style.pointerEvents = "none"; // Let clicks pass through
    container.style.zIndex = "2147483647"; // Max z-index

    nodes.forEach((node) => {
      // Extract numeric ID from "v2-node-X"
      const match = node.id.match(/\d+/);
      const shortId = match ? match[0] : node.id;

      // Draw bounding box
      const box = document.createElement("div");
      box.style.position = "absolute";
      box.style.left = `${node.boundingBox.x}px`;
      box.style.top = `${node.boundingBox.y}px`;
      box.style.width = `${node.boundingBox.width}px`;
      box.style.height = `${node.boundingBox.height}px`;
      box.style.border = "2px solid #FF00FF";
      box.style.backgroundColor = "rgba(255, 0, 255, 0.1)";
      box.style.boxSizing = "border-box";
      
      // Draw label tag
      const label = document.createElement("div");
      label.style.position = "absolute";
      label.style.left = "-2px"; // align with border
      label.style.top = "-22px"; // sit right above the box
      label.style.backgroundColor = "#FF00FF";
      label.style.color = "#FFFFFF";
      label.style.fontSize = "14px";
      label.style.fontWeight = "bold";
      label.style.padding = "2px 6px";
      label.style.borderRadius = "4px";
      label.style.whiteSpace = "nowrap";
      label.style.fontFamily = "monospace";
      label.textContent = shortId;

      box.appendChild(label);
      container.appendChild(box);
    });

    document.body.appendChild(container);
  }, elements);
}

/**
 * Removes the SoM overlay from the page.
 * Crucial to call this before executing actions or recording video frames.
 */
export async function removeSomOverlay(page: Page): Promise<void> {
  await page.evaluate(() => {
    const container = document.getElementById("demoflow-som-overlay-container");
    if (container) container.remove();
  });
}
