import sharp from "sharp";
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
  }).catch(() => {});
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Draw Set-of-Mark boxes onto a screenshot buffer instead of mutating the
 * recorded page. This keeps model-targeting labels out of the customer video.
 */
export async function annotateScreenshotWithSom(
  screenshotBuffer: Buffer,
  elements: InteractiveNode[],
): Promise<Buffer> {
  if (elements.length === 0) return screenshotBuffer;

  const image = sharp(screenshotBuffer);
  const metadata = await image.metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width <= 0 || height <= 0) return screenshotBuffer;

  const svgParts = [
    `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`,
  ];

  for (const element of elements) {
    const box = element.boundingBox;
    if (box.width <= 0 || box.height <= 0) continue;

    const x = Math.max(0, Math.min(width - 1, box.x));
    const y = Math.max(0, Math.min(height - 1, box.y));
    const w = Math.max(1, Math.min(width - x, box.width));
    const h = Math.max(1, Math.min(height - y, box.height));
    const shortId = escapeXml(element.id.replace("v2-node-", ""));
    const labelY = Math.max(0, y - 22);
    const labelWidth = Math.max(28, shortId.length * 10 + 12);

    svgParts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(255,0,255,0.10)" stroke="#FF00FF" stroke-width="2"/>`,
      `<rect x="${x}" y="${labelY}" width="${labelWidth}" height="20" rx="4" fill="#FF00FF"/>`,
      `<text x="${x + 6}" y="${labelY + 15}" font-size="14" font-family="monospace" font-weight="700" fill="#FFFFFF">${shortId}</text>`,
    );
  }

  svgParts.push("</svg>");

  return image
    .composite([{ input: Buffer.from(svgParts.join("")), top: 0, left: 0 }])
    .jpeg({ quality: 60 })
    .toBuffer();
}
