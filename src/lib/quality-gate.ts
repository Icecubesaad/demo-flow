import ffmpeg from "fluent-ffmpeg";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import os from "os";
import OpenAI from "openai";
import { trackOpenAICall } from "@/lib/cost-tracker";

export async function checkRecordingQuality(
  videoPath: string
): Promise<{ pass: true } | { pass: false; reason: string }> {
  // 1. Get duration
  const durationSec: number = await new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) return reject(err);
      resolve(metadata.format.duration ?? 0);
    });
  });

  if (durationSec < 3) {
    return { pass: false, reason: "too short" };
  }
  if (durationSec > 180) {
    return { pass: false, reason: "too long" };
  }

  // 2. Extract 10 frames
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "df-quality-"));
  const framePattern = path.join(tmpDir, "f_%03d.jpg");

  await new Promise<void>((resolve, reject) => {
    ffmpeg(videoPath)
      .outputOptions(["-vf", `fps=10/${Math.ceil(durationSec)}`])
      .output(framePattern)
      .on("end", () => resolve())
      .on("error", (err) => reject(err))
      .run();
  });

  // 3. Analyze frame brightness
  const frames = fs.readdirSync(tmpDir).filter((f) => f.endsWith(".jpg")).sort();
  const means: number[] = [];

  for (const frame of frames) {
    const stats = await sharp(path.join(tmpDir, frame)).stats();
    means.push(stats.channels[0].mean);
  }

  // Cleanup
  for (const frame of frames) {
    try { fs.unlinkSync(path.join(tmpDir, frame)); } catch { }
  }
  try { fs.rmdirSync(tmpDir); } catch { }

  if (means.length < 2) {
    return { pass: false, reason: "stuck/blank" };
  }

  const variance = means.reduce((sum, m) => sum + Math.pow(m - means[0], 2), 0) / means.length;
  if (variance < 5) {
    return { pass: false, reason: "stuck/blank" };
  }

  return { pass: true };
}

// ─── Post-scout validation ─────────────────────────────────────────

function isOpenRouter(): boolean {
  return !process.env.OPENAI_API_KEY && !!process.env.OPENROUTER_API_KEY;
}

function getValidationModel(): string {
  const envModel = process.env.DEMOFLOW_VISION_MODEL;
  if (envModel) return envModel;
  const prefix = isOpenRouter() ? "openai/" : "";
  return `${prefix}gpt-4.1-mini`;
}

/**
 * Ask a vision model whether the final-page screenshot plausibly matches
 * what the user wanted to demonstrate. Lenient by design — only flag
 * obvious failures (still on landing page, error message visible, totally
 * wrong content).
 *
 * Returns `{ ok: true }` on success, network failures, or missing API key
 * (fail-open — we don't want validation outages to block the pipeline).
 */
export async function validateFlowOutcome(
  finalScreenshotPath: string,
  description: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (process.env.DEMOFLOW_VALIDATE_DISABLE === "1") {
    return { ok: true };
  }

  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.warn("[Validate] No API key set, skipping flow outcome validation");
    return { ok: true };
  }

  let imageB64: string;
  try {
    // Downscale to 1024w for cheap tokens
    const buf = await sharp(finalScreenshotPath)
      .resize({ width: 1024, fit: "inside" })
      .jpeg({ quality: 75 })
      .toBuffer();
    imageB64 = buf.toString("base64");
  } catch (err) {
    console.warn(`[Validate] Could not read screenshot ${finalScreenshotPath}: ${err instanceof Error ? err.message : err}`);
    return { ok: true };
  }

  const model = getValidationModel();
  const client = new OpenAI({
    apiKey,
    ...(isOpenRouter()
      ? {
          baseURL: "https://openrouter.ai/api/v1",
          defaultHeaders: {
            "HTTP-Referer": "https://demoflow.ai",
            "X-Title": "DemoFlow AI",
          },
        }
      : {}),
  });

  const prompt = `User wanted: "${description}"

Look at the final page screenshot. Does the page state plausibly match what the user wanted to demonstrate?

Be LENIENT. Only flag CLEAR failures:
- Still on the original homepage when the user wanted a deep page
- Error message or 404 visible
- Completely wrong content (e.g., user wanted pricing, page shows blog)

If the screenshot shows roughly what the user described (even with extra UI), respond ok:true.

Respond with JSON only: {"ok": true} OR {"ok": false, "reason": "<one short sentence>"}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    const response = await client.chat.completions.create(
      {
        model,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${imageB64}`, detail: "low" },
              },
            ],
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0,
        max_tokens: 100,
      },
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (response.usage) {
      trackOpenAICall("current", model, response.usage);
    }

    const content = response.choices[0]?.message?.content?.trim() ?? "";
    if (!content) {
      console.warn("[Validate] Empty response, defaulting to ok");
      return { ok: true };
    }

    let parsed: { ok?: boolean; reason?: string };
    try {
      parsed = JSON.parse(content);
    } catch {
      const m = content.match(/\{[\s\S]*\}/);
      if (!m) return { ok: true };
      parsed = JSON.parse(m[0]);
    }

    if (parsed.ok === false) {
      const reason = parsed.reason || "flow outcome did not match description";
      console.log(`[Validate] Flow outcome rejected: ${reason}`);
      return { ok: false, reason };
    }
    return { ok: true };
  } catch (err) {
    console.warn(`[Validate] Validation call failed (defaulting to ok): ${err instanceof Error ? err.message : err}`);
    return { ok: true };
  }
}
