import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";
import { EventLog, ClickEvent, ActivitySegment } from "@/remotion/types";

/**
 * Dead-time trimmer v4.
 *
 * Uses activity segments to keep only intentional demo beats. Long gaps are
 * removed so retries, page repeats, and agent thinking do not show up in the
 * customer-facing video.
 */

interface Segment {
  start: number; // seconds in original video
  end: number;   // seconds in original video
  type: "keep" | "gap";
}

const MIN_GAP_TO_TRIM = 0.35;
const GAP_SPEED_FACTOR = 4;
const MIN_SEGMENT_DURATION = 0.9; // minimum keep segment duration in seconds

function bufferAfter(label: string): number {
  if (label.startsWith("page-loaded") || label.startsWith("navigate")) return 0.4;
  if (label.startsWith("waitFor")) return 1.0;
  if (label.startsWith("type")) return 0.45;
  if (label.startsWith("click")) return 0.45;
  if (label.startsWith("scroll")) return 1.2;
  if (label.startsWith("finish")) return 2.2;
  return 0.6;
}

function bufferBefore(label: string): number {
  if (label.startsWith("type")) return 0.75;
  if (label.startsWith("click")) return 0.55;
  if (label.startsWith("scroll")) return 0.35;
  return 0.25;
}

/**
 * Convert activity segments to keep-windows with adaptive buffers,
 * merge overlaps, filter short segments, and identify gap segments.
 */
function computeSegments(activitySegments: ActivitySegment[], totalDurationMs: number): Segment[] {
  if (activitySegments.length === 0) {
    return [{ start: 0, end: totalDurationMs / 1000, type: "keep" }];
  }

  const durationSec = totalDurationMs / 1000;

  // Convert activity segments to seconds and add adaptive buffers
  const windows: Segment[] = activitySegments.map((seg) => ({
    start: Math.max(0, seg.startMs / 1000 - bufferBefore(seg.label)),
    end: Math.min(durationSec, seg.endMs / 1000 + bufferAfter(seg.label)),
    type: "keep" as const,
  }));

  // Sort by start time
  windows.sort((a, b) => a.start - b.start);

  // Merge overlapping windows
  const merged: Segment[] = [{ ...windows[0] }];
  for (let i = 1; i < windows.length; i++) {
    const last = merged[merged.length - 1];
    if (windows[i].start <= last.end) {
      // Overlapping window: extend the current keep segment.
      last.end = Math.max(last.end, windows[i].end);
    } else {
      merged.push({ ...windows[i] });
    }
  }

  // Filter out keep segments shorter than MIN_SEGMENT_DURATION
  const filtered = merged.filter((s) => s.end - s.start >= MIN_SEGMENT_DURATION);
  if (filtered.length === 0) {
    // If everything is too short, keep the longest one
    filtered.push(merged.sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]);
  }

  // Merge small gaps (< MIN_GAP_TO_TRIM) into previous keep segment
  const mergedWithGaps: Segment[] = [{ ...filtered[0] }];
  for (let i = 1; i < filtered.length; i++) {
    const last = mergedWithGaps[mergedWithGaps.length - 1];
    const gap = filtered[i].start - last.end;
    if (gap < MIN_GAP_TO_TRIM) {
      // Small gap: extend previous segment.
      last.end = filtered[i].end;
    } else {
      mergedWithGaps.push({ ...filtered[i] });
    }
  }

  // Build final ordered list. Long gaps are dropped so repeated page states
  // from agent thinking/recovery do not appear in the customer demo.
  const finalSegments: Segment[] = [];
  for (let i = 0; i < mergedWithGaps.length; i++) {
    const current = { ...mergedWithGaps[i] };
    const last = finalSegments[finalSegments.length - 1];
    if (last && current.start - last.end < MIN_GAP_TO_TRIM) {
      last.end = current.end;
    } else {
      finalSegments.push(current);
    }
  }

  return finalSegments;
}

/**
 * Remap event timestamps from original video time to trimmed video time.
 * Keep segments map 1:1; gap segments map at 1/GAP_SPEED_FACTOR.
 */
function remapTimestamps(events: ClickEvent[], segments: Segment[]): ClickEvent[] {
  const segmentOffsets: { originalStart: number; originalEnd: number; trimmedStart: number; type: "keep" | "gap" }[] = [];
  let trimmedCursor = 0;
  for (const seg of segments) {
    segmentOffsets.push({
      originalStart: seg.start,
      originalEnd: seg.end,
      trimmedStart: trimmedCursor,
      type: seg.type,
    });
    const segDuration = seg.type === "gap" ? (seg.end - seg.start) / GAP_SPEED_FACTOR : (seg.end - seg.start);
    trimmedCursor += segDuration;
  }

  return events.map((event) => {
    const originalTimeSec = event.timestamp / 1000;

    // Find which segment this event falls into
    for (const so of segmentOffsets) {
      if (originalTimeSec >= so.originalStart && originalTimeSec <= so.originalEnd) {
        const offsetInSegment = originalTimeSec - so.originalStart;
        const compressedOffset = so.type === "gap" ? offsetInSegment / GAP_SPEED_FACTOR : offsetInSegment;
        const newTimestamp = (so.trimmedStart + compressedOffset) * 1000;
        return { ...event, timestamp: Math.round(newTimestamp) };
      }
    }

    // Event falls between segments or outside all segments: snap to nearest boundary.
    for (let i = 0; i < segmentOffsets.length; i++) {
      const so = segmentOffsets[i];
      if (originalTimeSec < so.originalStart) {
        return { ...event, timestamp: Math.round(so.trimmedStart * 1000) };
      }
    }

    // Event is after all segments: snap to end.
    const lastOffset = segmentOffsets[segmentOffsets.length - 1];
    const lastSegDuration = lastOffset.type === "gap"
      ? (lastOffset.originalEnd - lastOffset.originalStart) / GAP_SPEED_FACTOR
      : (lastOffset.originalEnd - lastOffset.originalStart);
    return { ...event, timestamp: Math.round((lastOffset.trimmedStart + lastSegDuration) * 1000) };
  });
}

/**
 * Remap activity segments from original video time to trimmed video time.
 */
function remapActivitySegments(activitySegments: ActivitySegment[], segments: Segment[]): ActivitySegment[] {
  const segmentOffsets: { originalStart: number; originalEnd: number; trimmedStart: number; type: "keep" | "gap" }[] = [];
  let trimmedCursor = 0;
  for (const seg of segments) {
    segmentOffsets.push({
      originalStart: seg.start,
      originalEnd: seg.end,
      trimmedStart: trimmedCursor,
      type: seg.type,
    });
    const segDuration = seg.type === "gap" ? (seg.end - seg.start) / GAP_SPEED_FACTOR : (seg.end - seg.start);
    trimmedCursor += segDuration;
  }

  return activitySegments.map((as) => {
    const startSec = as.startMs / 1000;
    const endSec = as.endMs / 1000;

    let newStart = as.startMs;
    let newEnd = as.endMs;

    for (const so of segmentOffsets) {
      if (startSec >= so.originalStart && startSec <= so.originalEnd) {
        const offset = startSec - so.originalStart;
        const compressedOffset = so.type === "gap" ? offset / GAP_SPEED_FACTOR : offset;
        newStart = Math.round((so.trimmedStart + compressedOffset) * 1000);
      }
      if (endSec >= so.originalStart && endSec <= so.originalEnd) {
        const offset = endSec - so.originalStart;
        const compressedOffset = so.type === "gap" ? offset / GAP_SPEED_FACTOR : offset;
        newEnd = Math.round((so.trimmedStart + compressedOffset) * 1000);
      }
    }

    return { ...as, startMs: newStart, endMs: newEnd };
  });
}

/**
 * Use ffmpeg to extract segments and concatenate them.
 * Keep segments play at normal speed; gap segments are speed-ramped.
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
    const seg = segments[i];
    const segPath = path.join(tempDir, `_trim_seg_${i}.mp4`);
    segmentFiles.push(segPath);

    const isGap = seg.type === "gap";

    await new Promise<void>((resolve, reject) => {
      ffmpeg(inputPath)
        .setStartTime(seg.start)
        .setDuration(seg.end - seg.start)
        .outputOptions([
          "-c:v", "libx264",
          "-preset", "fast",
          "-crf", "18",
          "-pix_fmt", "yuv420p",
          "-an",
          ...(isGap ? ["-vf", `setpts=${1 / GAP_SPEED_FACTOR}*PTS`] : []),
        ])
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
      .outputOptions([
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
      ])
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
  const outputPath = path.join(jobDir, "recording-trimmed.mp4");

  if (!fs.existsSync(inputPath)) {
    throw new Error(`[Trim] recording.mp4 not found at: ${inputPath}`);
  }

  const durationMs = eventLog.duration;
  const activitySegments = eventLog.activitySegments || [];

  console.log(`[Trim] Analyzing dead-time trimming for ${durationMs}ms with ${activitySegments.length} activity segments`);

  const segments = computeSegments(activitySegments, durationMs);
  console.log(`[Trim] Computed segments:`, segments);

  const remappedEvents = remapTimestamps(eventLog.events, segments);
  const remappedActivitySegments = remapActivitySegments(activitySegments, segments);

  // Calculate final trimmed duration and populate trimSegments metadata
  let trimmedDurationSec = 0;
  const trimSegments = [];

  for (const seg of segments) {
    const duration = seg.end - seg.start;
    const trimmedDuration = seg.type === "gap" ? duration / GAP_SPEED_FACTOR : duration;

    trimSegments.push({
      originalStart: seg.start,
      originalEnd: seg.end,
      trimmedStart: trimmedDurationSec,
      trimmedEnd: trimmedDurationSec + trimmedDuration,
      type: seg.type,
    });

    trimmedDurationSec += trimmedDuration;
  }

  const trimmedEventLog: EventLog = {
    ...eventLog,
    events: remappedEvents,
    duration: Math.round(trimmedDurationSec * 1000),
    activitySegments: remappedActivitySegments,
    // The video is physically trimmed below, so Remotion should play it
    // linearly instead of re-sequencing the original capture.
    trimSegments: undefined,
  };

  console.log(`[Trim] Trimming analysis completed. Trimmed duration: ${trimmedEventLog.duration}ms (original: ${durationMs}ms)`);
  try {
    await extractSegments(inputPath, outputPath, segments);
    console.log(`[Trim] Wrote physical trimmed video: ${outputPath}`);
    return { trimmedVideoPath: outputPath, trimmedEventLog };
  } catch (err) {
    console.warn("[Trim] Physical trim failed; falling back to original recording with segment metadata:", err);
    return {
      trimmedVideoPath: inputPath,
      trimmedEventLog: {
        ...trimmedEventLog,
        trimSegments,
      },
    };
  }
}
