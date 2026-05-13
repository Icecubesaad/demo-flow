import { NextResponse } from "next/server";
import { createJob, updateJob, createJobInSupabase, updateJobInSupabase } from "@/lib/job-store";
import { generateScript } from "@/lib/llm";
import { executeFlow, AuthOptions } from "@/lib/executor";
import { renderCinematicVideo } from "@/lib/render";
import { validateCookies, validateStorageState } from "@/lib/auth-validate";
import { validateAndResolveUrl } from "@/lib/url-validate";
import { checkUrlSafety } from "@/lib/safe-browsing";
import { tryAcquireSlot, releaseSlot } from "@/lib/rate-limit";
import { audit } from "@/lib/audit-log";
import { screenDescription, screenLLMOutput } from "@/lib/policy-guard";
import { analyzeSite } from "@/lib/site-analyzer";
import { runWithRetry } from "@/lib/retry-orchestrator";
import { checkAndIncrementUsage, refundUsage } from "@/lib/usage";
import { sendVideoReadyEmail, sendFailureEmail } from "@/lib/email";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { EventLog } from "@/remotion/types";
import fs from "fs";

function mapError(err: unknown): { message: string; code: string; status: number } {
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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { url, description, auth: rawAuth, captureTier } = body;

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

    // Resolve userId: from API key middleware header first, then session
    let userId: string | null = request.headers.get("x-user-id");
    let userEmail: string | null = null;

    if (!userId) {
      const supabase = await createServerSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
        userEmail = user.email ?? null;
      }
    } else {
      // Get email from profile for API key users
      const admin = createAdminClient();
      const { data: profile } = await admin.from("profiles").select("email").eq("id", userId).single();
      if (profile) userEmail = profile.email;
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!url || !description) {
      audit({ ip, userId, url, description, status: "validation_failed", error: "url and description are required" });
      return NextResponse.json(
        { error: "url and description are required" },
        { status: 400 }
      );
    }

    const v = await validateAndResolveUrl(url);
    if (!v.ok) {
      audit({ ip, userId, url, description, status: "validation_failed", error: v.reason });
      return NextResponse.json({ error: v.reason }, { status: 400 });
    }
    const s = await checkUrlSafety(url);
    if (!s.safe) {
      audit({ ip, userId, url, description, status: "validation_failed", error: `Unsafe URL: ${s.threats.join(", ")}` });
      return NextResponse.json(
        { error: `Unsafe URL: ${s.threats.join(", ")}` },
        { status: 400 }
      );
    }

    // Validate auth payload if provided
    let auth: AuthOptions | undefined;
    if (rawAuth && rawAuth.mode !== "none") {
      if (rawAuth.mode === "cookies") {
        const validation = validateCookies(rawAuth.cookies);
        if (!validation.ok) {
          return NextResponse.json(
            { error: `Invalid cookies: ${validation.errors.join(", ")}` },
            { status: 400 }
          );
        }
        auth = { mode: "cookies", cookies: validation.cleaned };
      } else if (rawAuth.mode === "storageState") {
        const validation = validateStorageState(rawAuth.storageState);
        if (!validation.ok) {
          return NextResponse.json(
            { error: `Invalid storageState: ${validation.errors.join(", ")}` },
            { status: 400 }
          );
        }
        auth = { mode: "storageState", storageState: validation.cleaned };
      } else if (rawAuth.mode === "browserbase") {
        auth = { mode: "browserbase", browserbaseContextId: rawAuth.browserbaseContextId };
      }
    }

    // Override capture tier if provided
    if (captureTier && ["hd", "qhd", "uhd"].includes(captureTier)) {
      process.env.DEMOFLOW_CAPTURE_TIER = captureTier;
    }

    const policy = screenDescription(description);
    if (!policy.ok) {
      audit({ ip, userId, url, description, status: "validation_failed", error: policy.reason });
      return NextResponse.json({ error: policy.reason }, { status: 400 });
    }

    // Usage check
    const usage = await checkAndIncrementUsage(userId);
    if (!usage.allowed) {
      return NextResponse.json({ error: usage.reason }, { status: 402 });
    }

    const jobId = crypto.randomUUID();
    const slot = tryAcquireSlot("default", jobId);
    if (!slot.ok) {
      await refundUsage(userId);
      return NextResponse.json({ error: slot.reason }, { status: 429 });
    }

    const job = createJob(url, description, jobId);
    await createJobInSupabase(jobId, userId, url, description);
    audit({ ip, userId, jobId: job.id, url, description, status: "started" });

    // Run the pipeline asynchronously
    (async () => {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Pipeline timed out after 15 minutes")), 15 * 60 * 1000)
        );
        await Promise.race([runPipeline(job.id, url, description, auth, ip, userId, userEmail), timeoutPromise]);
      } catch (err) {
        console.error(`Pipeline error for job ${job.id}:`, err);
        const mapped = mapError(err);
        updateJob(job.id, {
          status: "error",
          error: mapped.message,
          errorCode: mapped.code,
        });
        await updateJobInSupabase(job.id, userId, {
          status: "error",
          error_message: mapped.message,
          error_code: mapped.code,
        });
        await refundUsage(userId);
        if (userEmail) await sendFailureEmail(userEmail, mapped.message);
        audit({ ip, userId, jobId: job.id, url, description, status: "error", error: mapped.message, code: mapped.code });
      } finally {
        releaseSlot(job.id);
      }
    })();

    return NextResponse.json({ jobId: job.id }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}

async function runPipeline(
  jobId: string,
  url: string,
  description: string,
  auth: AuthOptions | undefined,
  ip: string | undefined,
  userId: string,
  userEmail: string | null
) {
  // Step 0: Pre-analyze the site so the LLM can ground its script.
  console.log(`[Pipeline ${jobId}] Step 0: Analyzing site...`);
  updateJob(jobId, { status: "generating_script", progress: 5 });
  await updateJobInSupabase(jobId, userId, { status: "generating_script", progress: 5 });
  const siteContext = await analyzeSite(url);
  console.log(`[Pipeline ${jobId}] Site context: title="${siteContext.title}", ${siteContext.headings.length} headings, ${siteContext.primaryCTAs.length} CTAs, login=${siteContext.hasLoginForm}, banner=${siteContext.hasCookieBanner}`);

  // Steps 1-2 wrapped in retry: script-gen + scout + post-scout validation.
  // On validation failure, regenerate the script with the failure as context.
  // Recording only runs on the successful attempt (validation throws first).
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
      { flowDescription: description }
    );
    console.log(`[Pipeline ${jobId}] Execution complete. Video: ${r.videoPath}, Duration: ${r.duration}ms`);
    return r;
  }, 2);

  // Step 3: Render cinematic video via Remotion
  console.log(`[Pipeline ${jobId}] Step 3: Rendering cinematic video...`);
  updateJob(jobId, { status: "rendering_video", progress: 65 });
  await updateJobInSupabase(jobId, userId, { status: "rendering_video", progress: 65 });
  const eventLog: EventLog = JSON.parse(
    fs.readFileSync(result.eventsPath, "utf-8")
  );
  const renderedPath = await renderCinematicVideo(
    jobId,
    eventLog,
    result.videoPath
  );
  console.log(`[Pipeline ${jobId}] Rendered to: ${renderedPath}`);

  // Step 4: Finalize — rendered video already uploaded to Supabase Storage
  // Motion blur is skipped for now (minterpolate is too slow/unreliable)
  console.log(`[Pipeline ${jobId}] Step 4: Finalizing video...`);
  updateJob(jobId, { status: "applying_motion_blur", progress: 85 });
  await updateJobInSupabase(jobId, userId, { status: "applying_motion_blur", progress: 85 });

  // renderedPath is now the Supabase Storage path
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
