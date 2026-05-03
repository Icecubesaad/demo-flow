import { NextResponse } from "next/server";
import { createJob, updateJob } from "@/lib/job-store";
import { generateScript } from "@/lib/llm";
import { executeFlow, AuthOptions } from "@/lib/executor";
import { renderCinematicVideo } from "@/lib/render";
import { validateCookies, validateStorageState } from "@/lib/auth-validate";
import { EventLog } from "@/remotion/types";
import fs from "fs";
import path from "path";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { url, description, auth: rawAuth, captureTier } = body;

    if (!url || !description) {
      return NextResponse.json(
        { error: "url and description are required" },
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

    const job = createJob(url, description);

    // Run the pipeline asynchronously
    runPipeline(job.id, url, description, auth).catch((err) => {
      console.error(`Pipeline error for job ${job.id}:`, err);
      updateJob(job.id, {
        status: "error",
        error: err.message || "Unknown error",
      });
    });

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
  auth?: AuthOptions
) {
  // Step 1: Generate script via LLM
  console.log(`[Pipeline ${jobId}] Step 1: Generating script...`);
  updateJob(jobId, { status: "generating_script", progress: 10 });
  const steps = await generateScript(url, description);
  console.log(`[Pipeline ${jobId}] Generated ${steps.length} steps:`, JSON.stringify(steps));

  // Step 2: Execute browser automation
  console.log(`[Pipeline ${jobId}] Step 2: Executing browser flow...`);
  updateJob(jobId, { status: "executing_flow", progress: 30 });
  const result = await executeFlow(jobId, steps, (step, total) => {
    const progress = 30 + Math.round((step / total) * 30);
    updateJob(jobId, { progress });
  }, auth);
  console.log(`[Pipeline ${jobId}] Execution complete. Video: ${result.videoPath}, Duration: ${result.duration}ms`);

  // Step 3: Render cinematic video via Remotion
  console.log(`[Pipeline ${jobId}] Step 3: Rendering cinematic video...`);
  updateJob(jobId, { status: "rendering_video", progress: 65 });
  const eventLog: EventLog = JSON.parse(
    fs.readFileSync(result.eventsPath, "utf-8")
  );
  const renderedPath = await renderCinematicVideo(
    jobId,
    eventLog,
    result.videoPath
  );
  console.log(`[Pipeline ${jobId}] Rendered to: ${renderedPath}`);

  // Step 4: Finalize — copy rendered video as final output
  // Motion blur is skipped for now (minterpolate is too slow/unreliable)
  console.log(`[Pipeline ${jobId}] Step 4: Finalizing video...`);
  updateJob(jobId, { status: "applying_motion_blur", progress: 85 });
  const finalPath = path.join(
    process.cwd(),
    "videos",
    jobId,
    "final.mp4"
  );
  fs.copyFileSync(renderedPath, finalPath);
  console.log(`[Pipeline ${jobId}] Final video: ${finalPath}`);

  // Step 5: Complete
  updateJob(jobId, {
    status: "complete",
    progress: 100,
    videoUrl: `/api/download?jobId=${jobId}`,
  });
  console.log(`[Pipeline ${jobId}] COMPLETE! Video URL: /api/download?jobId=${jobId}`);
}
