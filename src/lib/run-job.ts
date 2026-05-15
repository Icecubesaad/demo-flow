import fs from "fs";
import { updateJob, updateJobInSupabase } from "@/lib/job-store";
import { generateScript } from "@/lib/llm";
import { executeFlow, AuthOptions } from "@/lib/executor";
import { renderCinematicVideo } from "@/lib/render";
import { audit } from "@/lib/audit-log";
import { screenLLMOutput } from "@/lib/policy-guard";
import { analyzeSite } from "@/lib/site-analyzer";
import { runWithRetry } from "@/lib/retry-orchestrator";
import { refundUsage } from "@/lib/usage";
import { sendVideoReadyEmail, sendFailureEmail } from "@/lib/email";
import { releaseSlot } from "@/lib/rate-limit";
import { runWithJobContext } from "@/lib/job-context";
import { EventLog } from "@/remotion/types";

export interface RunJobInput {
  jobId: string;
  url: string;
  description: string;
  userId: string;
  userEmail: string | null;
  ip: string | undefined;
  auth?: AuthOptions;
  captureTier?: string;
}

export function mapPipelineError(err: unknown): { message: string; code: string; status: number } {
  const m = (err as Error).message || "Unknown error";
  if (m.includes("Protocol error") || m.includes("Target closed") || m.includes("Execution context")) {
    return { message: "The target site closed unexpectedly. Try again or use a different URL.", code: "TARGET_CLOSED", status: 502 };
  }
  if (m.includes("Timeout") || m.includes("timeout")) {
    return { message: "The site took too long to respond. Please try again.", code: "TIMEOUT", status: 504 };
  }
  if (m.includes("Rate limit") || m.includes("rate_limit") || m.includes("Too Many Requests")) {
    return { message: "Too many requests. Please wait a moment and try again.", code: "RATE_LIMIT", status: 429 };
  }
  if (m.includes("Network") || m.includes("net::ERR")) {
    return { message: "The site could not be reached. Check the URL and try again.", code: "NETWORK_ERROR", status: 502 };
  }
  if (m.includes("Validation failed") || m.includes("validation_failed")) {
    return { message: "The generated steps did not pass validation. Try a clearer description.", code: "VALIDATION_FAILED", status: 422 };
  }
  if (m.includes("Pipeline timed out")) {
    return { message: "Video generation timed out. The site may be slow or the description too complex.", code: "PIPELINE_TIMEOUT", status: 504 };
  }
  if (m.includes("No video recorded")) {
    return { message: "The site blocked or redirected our browser. Try a different URL.", code: "NO_VIDEO", status: 502 };
  }
  return { message: m, code: "UNKNOWN", status: 500 };
}

/**
 * Execute the full DemoFlow pipeline for a single job.
 * Wrapped in an AsyncLocalStorage context so cost tracking and any
 * other contextual logging attach to this jobId, not a global.
 *
 * Idempotent at the success path: writes are scoped to (jobId, userId).
 * Throws on fatal error; the worker (or legacy in-request runner) is
 * responsible for catching and persisting `error` status.
 */
export function runJob(input: RunJobInput): Promise<void> {
  const { jobId } = input;
  return runWithJobContext(jobId, async () => {
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Pipeline timed out after 15 minutes")), 15 * 60 * 1000)
      );
      await Promise.race([runPipeline(input), timeoutPromise]);
    } catch (err) {
      console.error(`[Pipeline ${jobId}] error:`, err);
      const mapped = mapPipelineError(err);
      updateJob(jobId, {
        status: "error",
        error: mapped.message,
        errorCode: mapped.code,
      });
      await updateJobInSupabase(jobId, input.userId, {
        status: "error",
        error_message: mapped.message,
        error_code: mapped.code,
      });
      await refundUsage(input.userId);
      if (input.userEmail) await sendFailureEmail(input.userEmail, mapped.message);
      audit({ ip: input.ip, userId: input.userId, jobId, url: input.url, description: input.description, status: "error", error: mapped.message, code: mapped.code });
    } finally {
      releaseSlot(jobId);
    }
  });
}

async function runPipeline(input: RunJobInput): Promise<void> {
  const { jobId, url, description, userId, userEmail, ip, auth, captureTier } = input;

  // Step 0: Pre-analyze the site so the LLM can ground its script.
  console.log(`[Pipeline ${jobId}] Step 0: Analyzing site...`);
  updateJob(jobId, { status: "generating_script", progress: 5 });
  await updateJobInSupabase(jobId, userId, { status: "generating_script", progress: 5 });
  const siteContext = await analyzeSite(url);
  console.log(`[Pipeline ${jobId}] Site context: title="${siteContext.title}", ${siteContext.headings.length} headings, ${siteContext.primaryCTAs.length} CTAs, login=${siteContext.hasLoginForm}, banner=${siteContext.hasCookieBanner}`);

  // Steps 1-2 wrapped in retry: script-gen + scout + post-scout validation.
  const result = await runWithRetry(async (attempt, lastError) => {
    console.log(`[Pipeline ${jobId}] Attempt ${attempt}: Generating script${lastError ? " (with prior failure context)" : ""}...`);
    updateJob(jobId, { status: "generating_script", progress: 10 });
    await updateJobInSupabase(jobId, userId, { status: "generating_script", progress: 10 });
    const steps = await generateScript(url, description, siteContext, lastError);
    const llmPolicy = screenLLMOutput(steps, description);
    if (!llmPolicy.ok) {
      throw new Error(llmPolicy.reason);
    }
    console.log(`[Pipeline ${jobId}] Generated ${steps.length} steps:`, JSON.stringify(steps));

    console.log(`[Pipeline ${jobId}] Attempt ${attempt}: Executing browser flow...`);
    updateJob(jobId, { status: "executing_flow", progress: 30 });
    await updateJobInSupabase(jobId, userId, { status: "executing_flow", progress: 30 });
    const r = await executeFlow(
      jobId,
      steps,
      async (step, total) => {
        const progress = 30 + Math.round((step / total) * 30);
        updateJob(jobId, { progress });
        await updateJobInSupabase(jobId, userId, { progress });
      },
      auth,
      { flowDescription: description, captureTier }
    );
    console.log(`[Pipeline ${jobId}] Execution complete. Video: ${r.videoPath}, Duration: ${r.duration}ms`);
    return r;
  }, 2);

  // Step 3: Render cinematic video via Remotion
  console.log(`[Pipeline ${jobId}] Step 3: Rendering cinematic video...`);
  updateJob(jobId, { status: "rendering_video", progress: 65 });
  await updateJobInSupabase(jobId, userId, { status: "rendering_video", progress: 65 });
  const eventLog: EventLog = JSON.parse(fs.readFileSync(result.eventsPath, "utf-8"));
  const renderedPath = await renderCinematicVideo(jobId, eventLog, result.videoPath);
  console.log(`[Pipeline ${jobId}] Rendered to: ${renderedPath}`);

  // Step 4: Finalize
  console.log(`[Pipeline ${jobId}] Step 4: Finalizing video...`);
  updateJob(jobId, { status: "applying_motion_blur", progress: 85 });
  await updateJobInSupabase(jobId, userId, { status: "applying_motion_blur", progress: 85 });

  const storagePath = renderedPath;
  console.log(`[Pipeline ${jobId}] Final video path: ${storagePath}`);

  // Cleanup local recording
  try { fs.unlinkSync(result.videoPath); } catch { }
  try { fs.unlinkSync(result.eventsPath); } catch { }

  // Step 5: Complete
  updateJob(jobId, {
    status: "complete",
    progress: 100,
    videoUrl: storagePath,
  });
  await updateJobInSupabase(jobId, userId, {
    status: "complete",
    progress: 100,
    video_url: storagePath,
    duration_ms: result.duration,
    completed_at: new Date().toISOString(),
  });
  if (userEmail) await sendVideoReadyEmail(userEmail, `/api/download?jobId=${jobId}`, jobId);
  audit({ ip, userId, jobId, url, description, status: "complete" });
  console.log(`[Pipeline ${jobId}] COMPLETE! Video URL: /api/download?jobId=${jobId}`);
}
