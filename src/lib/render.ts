import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";
import { EventLog } from "@/remotion/types";
import { trimDeadTime } from "@/lib/trim";
import { checkRecordingQuality } from "@/lib/quality-gate";
import { uploadVideoToStorage } from "@/lib/storage";
import { getProjectRoot } from "@/lib/project-root";

const VIDEOS_DIR = path.join(getProjectRoot(), "videos");

// ─── Bundle cache ──────────────────────────────────────────────────
// bundle() takes 15-25s. Cache it across renders within the same
// server process. Server restart picks up code changes.
let cachedBundleLocation: string | null = null;
let cachedBundlePromise: Promise<string> | null = null;

async function getBundle(): Promise<string> {
  if (cachedBundleLocation) return cachedBundleLocation;
  if (cachedBundlePromise) return cachedBundlePromise;
  cachedBundlePromise = bundle({
    entryPoint: path.resolve(getProjectRoot(), "src", "remotion", "index.tsx"),
    publicDir: path.resolve(getProjectRoot(), "public"),
  }).then((loc) => {
    // Remotion's serveUrl expects the raw filesystem path to the bundle directory.
    // It will serve it via a local HTTP server internally.
    cachedBundleLocation = loc;
    console.log(`[Render] Bundle cached at: ${loc}`);
    return loc;
  }).catch((err) => {
    cachedBundlePromise = null;
    throw new Error(`[Render] Bundle failed: ${err instanceof Error ? err.message : err}`);
  });
  return cachedBundlePromise;
}

/**
 * Convert Playwright's webm recording to mp4 with proper metadata.
 * Playwright records webm with metadata at the end, which causes
 * MEDIA_ELEMENT_ERROR in Remotion. FFmpeg remuxes it properly.
 */
async function convertWebmToMp4(
  inputPath: string,
  outputPath: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .outputOptions(["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-an"])
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(new Error(`FFmpeg webm→mp4 error: ${err.message}`)))
      .run();
  });
}

export async function renderCinematicVideo(
  jobId: string,
  eventLog: EventLog,
  rawVideoPath: string
): Promise<string> {
  const jobDir = path.join(VIDEOS_DIR, jobId);
  const outputPath = path.join(jobDir, "rendered.mp4");

  // Step 1: Convert webm to mp4 (Playwright webm has broken metadata for Remotion)
  const mp4Path = path.join(jobDir, "recording.mp4");
  if (!fs.existsSync(rawVideoPath)) {
    throw new Error(`[Render] Raw video not found at: ${rawVideoPath}`);
  }
  console.log(`[Render] Converting webm to mp4: ${rawVideoPath} → ${mp4Path}`);
  await convertWebmToMp4(rawVideoPath, mp4Path);

  // Step 2: Trim dead time (LLM thinking pauses, page load waits)
  console.log(`[Render] Trimming dead time...`);
  const { trimmedVideoPath, trimmedEventLog } = await trimDeadTime(jobDir, eventLog);

  // Use trimmed versions for the rest of the pipeline
  const videoForRender = trimmedVideoPath;
  const eventsForRender = trimmedEventLog;

  // Copy the video to public dir so Remotion can access it via staticFile
  const publicDir = path.join(getProjectRoot(), "public", "jobs", jobId);
  fs.mkdirSync(publicDir, { recursive: true });
  const publicVideoPath = path.join(publicDir, "recording.mp4");
  try {
    if (fs.existsSync(publicVideoPath)) fs.unlinkSync(publicVideoPath);
    fs.symlinkSync(path.resolve(videoForRender), publicVideoPath);
  } catch (e) {
    console.warn("[Render] Symlink failed, fallback to copy:", e);
    fs.copyFileSync(videoForRender, publicVideoPath);
  }

  // Write trimmed event log to public dir for Remotion
  const publicEventsPath = path.join(publicDir, "events.json");
  fs.writeFileSync(publicEventsPath, JSON.stringify(eventsForRender, null, 2));

  // Bundle the Remotion project (cached across renders)
  console.log(`[Render] Bundling Remotion project...`);
  const bundleLocation = await getBundle();

  // Copy assets to bundle public folders since the bundle is cached and won't automatically see new files in the root public dir
  const bundleJobDir = path.join(bundleLocation, "jobs", jobId);
  const bundlePublicJobDir = path.join(bundleLocation, "public", "jobs", jobId);
  for (const dir of [bundleJobDir, bundlePublicJobDir]) {
    fs.mkdirSync(dir, { recursive: true });
    try {
      fs.copyFileSync(publicVideoPath, path.join(dir, "recording.mp4"));
      fs.copyFileSync(publicEventsPath, path.join(dir, "events.json"));
    } catch (copyErr) {
      console.warn(`[Render] Warning: failed to copy asset to ${dir}:`, copyErr);
    }
  }

  // Select the composition
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "DemoVideo",
    timeoutInMilliseconds: 600000,
    inputProps: {
      eventLog: eventsForRender,
      videoSrc: `jobs/${jobId}/recording.mp4`,
      windowTitle: eventsForRender.url,
    },
  });

  // Calculate duration from trimmed event log. The Remotion composition adds
  // the end card after the browser footage instead of covering the final state.
  const fps = 30;
  const contentDurationInFrames = Math.ceil((eventsForRender.duration / 1000) * fps);
  const durationInFrames = contentDurationInFrames + fps * 2;
  composition.durationInFrames = Math.max(durationInFrames, 90); // At least 3 seconds

  // Quality gate
  console.log(`[Render] Checking recording quality...`);
  const quality = await checkRecordingQuality(videoForRender);
  if (!quality.pass) {
    throw new Error(`[Render] Quality check failed: ${quality.reason}`);
  }

  // Render
  console.log(`[Render] Rendering ${composition.durationInFrames} frames at ${fps}fps...`);
  let lastLoggedPercent = -1;
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: outputPath,
    crf: 18,
    concurrency: parseInt(process.env.REMOTION_CONCURRENCY ?? "2", 10),
    muted: true, // No audio — skip audio preprocessing (fixes Windows temp dir crash)
    timeoutInMilliseconds: 600000,
    inputProps: {
      eventLog: eventsForRender,
      videoSrc: `jobs/${jobId}/recording.mp4`,
      windowTitle: eventsForRender.url,
    },
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastLoggedPercent + 5) {
        lastLoggedPercent = pct;
        console.log(`[Render] Progress: ${pct}%`);
      }
    },
  });

  console.log(`[Render] Complete: ${outputPath}`);

  // Upload to R2 Storage
  const storagePath = `videos/${jobId}/${Date.now()}.mp4`;
  const publicUrl = await uploadVideoToStorage(outputPath, storagePath);
  console.log(`[Render] Uploaded to R2: ${publicUrl}`);

  // Delete local file after upload
  try { fs.unlinkSync(outputPath); } catch { }

  // Return the public URL or storage key
  return publicUrl;
}

