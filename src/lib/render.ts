import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";
import { EventLog } from "@/remotion/types";

const VIDEOS_DIR = path.join(process.cwd(), "videos");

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
      .outputOptions(["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-an"])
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

  // Convert webm to mp4 first (Playwright webm has broken metadata for Remotion)
  const mp4Path = path.join(jobDir, "recording.mp4");
  console.log(`[Render] Converting webm to mp4: ${rawVideoPath} → ${mp4Path}`);
  await convertWebmToMp4(rawVideoPath, mp4Path);

  // Copy mp4 video to public dir so Remotion can access it via staticFile
  const publicDir = path.join(process.cwd(), "public", "jobs", jobId);
  fs.mkdirSync(publicDir, { recursive: true });
  const publicVideoPath = path.join(publicDir, "recording.mp4");
  fs.copyFileSync(mp4Path, publicVideoPath);

  // Write event log to public dir for Remotion
  const publicEventsPath = path.join(publicDir, "events.json");
  fs.writeFileSync(publicEventsPath, JSON.stringify(eventLog, null, 2));

  // Bundle the Remotion project
  const entryPoint = path.join(
    process.cwd(),
    "src",
    "remotion",
    "index.tsx"
  );

  console.log(`[Render] Bundling Remotion project...`);
  const bundleLocation = await bundle({
    entryPoint,
    publicDir: path.join(process.cwd(), "public"),
  });

  // Select the composition
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "DemoVideo",
    inputProps: {
      eventLog,
      videoSrc: `jobs/${jobId}/recording.mp4`,
      windowTitle: eventLog.url,
    },
  });

  // Calculate duration from event log
  const fps = 30;
  const durationInFrames = Math.ceil(
    (eventLog.duration / 1000) * fps
  );
  composition.durationInFrames = Math.max(durationInFrames, 90); // At least 3 seconds

  // Render
  console.log(`[Render] Rendering ${composition.durationInFrames} frames at ${fps}fps...`);
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: outputPath,
    crf: 18,
    inputProps: {
      eventLog,
      videoSrc: `jobs/${jobId}/recording.mp4`,
      windowTitle: eventLog.url,
    },
    onProgress: ({ progress }) => {
      console.log(`[Render] Progress: ${(progress * 100).toFixed(1)}%`);
    },
  });

  return outputPath;
}
