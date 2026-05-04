import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";
import { EventLog, ClickEvent, ActivitySegment } from "@/remotion/types";

/**
 * Dead-time trimmer v2.
 *
 * Uses the activity segments recorded during the recording pass to know
 * exactly when visible things happen (page transitions, typing, scrolling,
 * cursor movements). Only trims the gaps BETWEEN activity segments — the
 * dead time where the AI was thinking or verifying coordinates.
 *
 * Each activity segment already has a 0.5-1s buffer built into it from
 * the recording pass (the waitForTimeout calls after each action).
 */

interface Segment {
  start: number; // seconds in original video
  end: number;   // seconds in original video
}

const BUFFER_BEFORE = 1.0;  // must cover CURSOR_MOVE_DURATION_MS (700ms) so cursor approach is visible
const BUFFER_AFTER = 0.5;   // seconds to keep after each activity
const MIN_GAP_TO_TRIM = 1.5; // only trim gaps longer than this (seconds)

/**
 * Convert activity segments to keep-windows with buffers, then merge overlapping ones.
 */
function computeKeepSegments(activitySegments: ActivitySegment[], totalDurationMs: number): Segment[] {
  if (activitySegments.length === 0) {
    return [{ start: 0, end: totalDurationMs / 1000 }];
  }

  const durationSec = totalDurationMs / 1000;

  // Convert activity segments to seconds and add buffers
  const windows: Segment[] = activitySegments.map((seg) => ({
    start: Math.max(0, seg.startMs / 1000 - BUFFER_BEFORE),
    end: Math.min(durationSec, seg.endMs / 1000 + BUFFER_AFTER),
  }));

  // Sort by start time
  windows.sort((a, b) => a.start - b.start);

  // Merge overlapping or close windows (gap < MIN_GAP_TO_TRIM)
  const merged: Segment[] = [{ ...windows[0] }];
  for (let i = 1; i < windows.length; i++) {
    const last = merged[merged.length - 1];
    const gap = windows[i].start - last.end;

    if (gap <= MIN_GAP_TO_TRIM) {
      // Gap is small enough — merge (keep the whole gap, it's not worth cutting)
      last.end = Math.max(last.end, windows[i].end);
    } else {
      // Gap is significant — start a new segment (this gap will be trimmed)
      merged.push({ ...windows[i] });
    }
  }

  return merged;
}

/**
 * Remap event timestamps from original video time to trimmed video time.
 */
function remapTimestamps(events: ClickEvent[], segments: Segment[]): ClickEvent[] {
  const segmentOffsets: { originalStart: number; originalEnd: number; trimmedStart: number }[] = [];
  let trimmedCursor = 0;
  for (const seg of segments) {
    segmentOffsets.push({
      originalStart: seg.start,
      originalEnd: seg.end,
      trimmedStart: trimmedCursor,
    });
    trimmedCursor += seg.end - seg.start;
  }

  return events.map((event) => {
    const originalTimeSec = event.timestamp / 1000;

    // Find which segment this event falls into
    for (const so of segmentOffsets) {
      if (originalTimeSec >= so.originalStart && originalTimeSec <= so.originalEnd) {
        const offsetInSegment = originalTimeSec - so.originalStart;
        const newTimestamp = (so.trimmedStart + offsetInSegment) * 1000;
        return { ...event, timestamp: Math.round(newTimestamp) };
      }
    }

    // Event falls in a trimmed gap — snap to nearest segment boundary
    for (let i = 0; i < segmentOffsets.length; i++) {
      const so = segmentOffsets[i];
      if (originalTimeSec < so.originalStart) {
        // Before this segment — snap to its start
        return { ...event, timestamp: Math.round(so.trimmedStart * 1000) };
      }
    }

    // Event is after all segments — snap to end
    const lastOffset = segmentOffsets[segmentOffsets.length - 1];
    const lastSegDuration = lastOffset.originalEnd - lastOffset.originalStart;
    return { ...event, timestamp: Math.round((lastOffset.trimmedStart + lastSegDuration) * 1000) };
  });
}

/**
 * Remap activity segments from original video time to trimmed video time.
 */
function remapActivitySegments(activitySegments: ActivitySegment[], segments: Segment[]): ActivitySegment[] {
  const segmentOffsets: { originalStart: number; originalEnd: number; trimmedStart: number }[] = [];
  let trimmedCursor = 0;
  for (const seg of segments) {
    segmentOffsets.push({
      originalStart: seg.start,
      originalEnd: seg.end,
      trimmedStart: trimmedCursor,
    });
    trimmedCursor += seg.end - seg.start;
  }

  return activitySegments.map((as) => {
    const startSec = as.startMs / 1000;
    const endSec = as.endMs / 1000;

    let newStart = as.startMs;
    let newEnd = as.endMs;

    for (const so of segmentOffsets) {
      if (startSec >= so.originalStart && startSec <= so.originalEnd) {
        newStart = Math.round((so.trimmedStart + (startSec - so.originalStart)) * 1000);
      }
      if (endSec >= so.originalStart && endSec <= so.originalEnd) {
        newEnd = Math.round((so.trimmedStart + (endSec - so.originalStart)) * 1000);
      }
    }

    return { ...as, startMs: newStart, endMs: newEnd };
  });
}

/**
 * Use ffmpeg to extract and concatenate only the keep segments.
 */
async function extractSegments(
  inputPath: string,
  outputPath: string,
  segments: Segment[]
): Promise<void> {
  const tempDir = path.dirname(outputPath);
  const segmentFiles: string[] = [];

  // Extract each segment as a separate file
  for (let i = 0; i < segments.length; i++) {
    const segPath = path.join(tempDir, `_trim_seg_${i}.mp4`);
    segmentFiles.push(segPath);

    await new Promise<void>((resolve, reject) => {
      ffmpeg(inputPath)
        .setStartTime(segments[i].start)
        .setDuration(segments[i].end - segments[i].start)
        .outputOptions(["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", "-an"])
        .output(segPath)
        .on("end", () => resolve())
        .on("error", (err) => reject(new Error(`FFmpeg segment ${i} error: ${err.message}`)))
        .run();
    });
  }

  // Write concat list file
  const concatListPath = path.join(tempDir, "_trim_concat.txt");
  const concatContent = segmentFiles.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n");
  fs.writeFileSync(concatListPath, concatContent);

  // Concatenate all segments
  await new Promise<void>((resolve, reject) => {
    ffmpeg()
      .input(concatListPath)
      .inputOptions(["-f", "concat", "-safe", "0"])
      .outputOptions(["-c", "copy"])
      .output(outputPath)
      .on("end", () => resolve())
      .on("error", (err) => reject(new Error(`FFmpeg concat error: ${err.message}`)))
      .run();
  });

  // Cleanup temp files
  for (const f of segmentFiles) {
    try { fs.unlinkSync(f); } catch { }
  }
  try { fs.unlinkSync(concatListPath); } catch { }
}

/**
 * Main trimming function.
 * Takes the recording.mp4 and event log (with activity segments), produces
 * a trimmed.mp4 and updated event log with remapped timestamps.
 */
export async function trimDeadTime(
  jobDir: string,
  eventLog: EventLog
): Promise<{ trimmedVideoPath: string; trimmedEventLog: EventLog }> {
  const inputPath = path.join(jobDir, "recording.mp4");
  const trimmedPath = path.join(jobDir, "trimmed.mp4");

  if (!fs.existsSync(inputPath)) {
    throw new Error(`[Trim] recording.mp4 not found at: ${inputPath}`);
  }

  // If no activity segments recorded (old event logs), skip trimming
  if (!eventLog.activitySegments || eventLog.activitySegments.length === 0) {
    console.log(`[Trim] No activity segments found, skipping trim`);
    return { trimmedVideoPath: inputPath, trimmedEventLog: eventLog };
  }

  const keepSegments = computeKeepSegments(eventLog.activitySegments, eventLog.duration);

  // Calculate how much time we're saving
  const originalDuration = eventLog.duration / 1000;
  const trimmedDuration = keepSegments.reduce((sum, s) => sum + (s.end - s.start), 0);
  const savedTime = originalDuration - trimmedDuration;

  console.log(`[Trim] ═══════════════════════════════════════════`);
  console.log(`[Trim] Original: ${originalDuration.toFixed(1)}s → Trimmed: ${trimmedDuration.toFixed(1)}s (saved ${savedTime.toFixed(1)}s)`);
  console.log(`[Trim] ─── Activity Segments (${eventLog.activitySegments.length}) ───`);
  for (const seg of eventLog.activitySegments) {
    console.log(`[Trim]   [${(seg.startMs/1000).toFixed(1)}s - ${(seg.endMs/1000).toFixed(1)}s] (${((seg.endMs-seg.startMs)/1000).toFixed(1)}s) ${seg.label}`);
  }
  console.log(`[Trim] ─── Keep Segments (${keepSegments.length}) ───`);
  for (let i = 0; i < keepSegments.length; i++) {
    const s = keepSegments[i];
    console.log(`[Trim]   Segment ${i}: [${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s] (${(s.end-s.start).toFixed(1)}s)`);
    if (i < keepSegments.length - 1) {
      const gap = keepSegments[i+1].start - s.end;
      console.log(`[Trim]     → GAP: ${gap.toFixed(1)}s (TRIMMED)`);
    }
  }
  console.log(`[Trim] ─── Original Events ───`);
  for (const evt of eventLog.events) {
    console.log(`[Trim]   ${evt.type} "${evt.label}" @ ${(evt.timestamp/1000).toFixed(2)}s (${evt.x},${evt.y})${evt.typingDuration ? ` typing:${evt.typingDuration}ms` : ''}${evt.causedNavigation ? ' [NAV]' : ''}`);
  }

  // If there's less than 2s of dead time, skip trimming
  if (savedTime < 2.0) {
    console.log(`[Trim] Less than 2s of dead time, skipping trim`);
    return { trimmedVideoPath: inputPath, trimmedEventLog: eventLog };
  }

  // Extract and concatenate keep segments
  await extractSegments(inputPath, trimmedPath, keepSegments);

  // Remap event timestamps
  const trimmedEvents = remapTimestamps(eventLog.events, keepSegments);
  const trimmedActivitySegments = remapActivitySegments(eventLog.activitySegments, keepSegments);

  const trimmedEventLog: EventLog = {
    ...eventLog,
    events: trimmedEvents,
    duration: Math.round(trimmedDuration * 1000),
    activitySegments: trimmedActivitySegments,
  };

  console.log(`[Trim] ─── Remapped Events (trimmed timeline) ───`);
  for (let i = 0; i < trimmedEvents.length; i++) {
    const orig = eventLog.events[i];
    const remapped = trimmedEvents[i];
    console.log(`[Trim]   ${remapped.type} "${remapped.label}" ${(orig.timestamp/1000).toFixed(2)}s → ${(remapped.timestamp/1000).toFixed(2)}s (${remapped.x},${remapped.y})${remapped.causedNavigation ? ' [NAV]' : ''}`);
  }
  console.log(`[Trim] ═══════════════════════════════════════════`);

  console.log(`[Trim] Complete: ${trimmedPath}`);
  return { trimmedVideoPath: trimmedPath, trimmedEventLog };
}
