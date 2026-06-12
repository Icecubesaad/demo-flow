import OpenAI from "openai";
import fs from "fs";
import { trackOpenAICall } from "@/lib/cost-tracker";
import { getSecondaryModel } from "@/lib/model-config";

interface ModerationResult {
  safe: boolean;
  reason?: string;
}

export async function moderateScreenshot(imagePath: string): Promise<ModerationResult> {
  const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.warn("[Moderate] No API key set, skipping content moderation");
    return { safe: true };
  }

  const model = getSecondaryModel();
  const client = new OpenAI({
    apiKey,
    ...(process.env.OPENROUTER_API_KEY ? {
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": "https://demoflow.ai",
        "X-Title": "DemoFlow AI",
      },
    } : {}),
  });

  const imageBuffer = fs.readFileSync(imagePath);
  const base64Image = imageBuffer.toString("base64");

  try {
    const response = await client.chat.completions.create({
      model,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are moderating an automated demo video service. Look at the screenshot.
Does the page contain: pornographic content, graphic violence, illegal facilitation, hate speech, or CSAM?
Respond JSON: {"safe":true} or {"safe":false,"reason":"<category>"}
Be lenient. Normal e-commerce/dating/news/adult-themed-but-non-explicit content is SAFE.`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`,
                detail: "low",
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 200,
      temperature: 0,
    });

    if (response.usage) {
      trackOpenAICall(model, response.usage);
    }

    const content = response.choices[0]?.message?.content;
    if (!content) {
      console.warn("[Moderate] Empty moderation response, failing open");
      return { safe: true };
    }

    const parsed = JSON.parse(content) as ModerationResult;
    if (!parsed.safe && parsed.reason) {
      console.warn(`[Moderate] Content flagged: ${parsed.reason}`);
    }
    return parsed;
  } catch (err) {
    console.warn(
      `[Moderate] Moderation call failed: ${err instanceof Error ? err.message : err}, failing open`
    );
    return { safe: true };
  }
}
