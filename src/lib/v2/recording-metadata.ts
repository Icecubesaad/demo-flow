import { DemoEvent } from "./types";
import { EventLog, ClickEvent, ActivitySegment } from "@/remotion/types";

/**
 * Convert a stream of rich V2 DemoEvents into a fully backward-compatible
 * Remotion EventLog format. Calculates high-precision coordinates for cursor animations
 * and automatically populates ActivitySegments to enable dead-time video trimming.
 */
export function buildEventLog(
  demoEvents: DemoEvent[],
  totalDurationMs: number,
  startingUrl: string,
  viewport = { width: 1440, height: 900 }
): EventLog {
  const events: ClickEvent[] = [];
  const activitySegments: ActivitySegment[] = [];

  for (const de of demoEvents) {
    // 1. Calculate cursor focus coordinates
    let x = viewport.width / 2;
    let y = viewport.height / 2;
    let boundingBox = de.target?.boundingBox
      ? {
          x: de.target.boundingBox.x,
          y: de.target.boundingBox.y,
          width: de.target.boundingBox.width,
          height: de.target.boundingBox.height,
        }
      : undefined;

    if (boundingBox) {
      x = boundingBox.x + boundingBox.width / 2;
      y = boundingBox.y + boundingBox.height / 2;
    }

    // 2. Map event action type
    let clickType: ClickEvent["type"] = "click";
    if (de.type === "type") clickType = "type";
    else if (de.type === "scroll") clickType = "scroll";
    else if (de.type === "navigation") clickType = "navigate";
    else if (de.type === "wait") clickType = "screenshot"; // Treat wait as a dwell screenshot
    else if (de.type === "highlight") clickType = "highlight";

    // 3. Construct ClickEvent
    events.push({
      x,
      y,
      timestamp: de.timestampMs,
      label: de.label,
      type: clickType,
      boundingBox,
      typingDuration: de.type === "type" ? 1500 : undefined,
      duration: de.type === "wait" || de.type === "highlight" ? de.durationMs || 2000 : undefined,
      // V2 Metadata mappings
      semanticTargetInfo: de.target ? { role: de.target.role, text: de.target.text, id: (de.target as any).id } : undefined,
      confidence: de.target?.confidence,
      demoStepId: de.demoStepId,
      visualIntent: de.visualIntent,
      dwellReason: de.dwellReason,
      zoomHint: de.zoomHint,
      scrollMetadata: de.scrollMetadata,
    });

    // 4. Record ActivitySegments for dead-time trimming
    // Active events define the windows of time where visual elements are in action.
    let duration = 1000; // default active buffer
    if (de.type === "type") duration = 2000;
    else if (de.type === "wait" || de.type === "highlight") duration = de.durationMs || 2000;
    else if (de.type === "navigation") duration = 3000; // longer for page navigation loads

    activitySegments.push({
      startMs: Math.max(0, de.timestampMs - 200),
      endMs: Math.min(totalDurationMs, de.timestampMs + duration),
      label: `${de.type}-${de.label.substring(0, 15).toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
    });
  }

  return {
    events,
    duration: totalDurationMs,
    viewport,
    url: startingUrl,
    activitySegments,
  };
}
