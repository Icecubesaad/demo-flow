import { renderCinematicVideo } from "../src/lib/render";
import { EventLog } from "../src/remotion/types";
import fs from "fs";
import path from "path";

const jobId = "710e5c24-9851-4b31-9763-c605db0544ac";
const jobDir = path.join(process.cwd(), "videos", jobId);

async function main() {
  console.log(`[Manual Render] Starting render for job: ${jobId}`);
  
  // Read the event log
  const eventsPath = path.join(jobDir, "events.json");
  const eventLog: EventLog = JSON.parse(fs.readFileSync(eventsPath, "utf-8"));
  
  // Path to the raw video
  const rawVideoPath = path.join(jobDir, "raw.webm");
  
  console.log(`[Manual Render] Event log loaded: ${eventLog.events.length} events, ${eventLog.duration}ms duration`);
  console.log(`[Manual Render] Raw video: ${rawVideoPath}`);
  
  try {
    const outputPath = await renderCinematicVideo(jobId, eventLog, rawVideoPath);
    console.log(`[Manual Render] ✓ Render complete: ${outputPath}`);
    
    // Update job status
    const jobPath = path.join(jobDir, "job.json");
    const job = JSON.parse(fs.readFileSync(jobPath, "utf-8"));
    job.status = "complete";
    job.progress = 100;
    fs.writeFileSync(jobPath, JSON.stringify(job, null, 2));
    
    console.log(`[Manual Render] ✓ Job status updated to complete`);
  } catch (error) {
    console.error(`[Manual Render] ✗ Render failed:`, error);
    process.exit(1);
  }
}

main();
