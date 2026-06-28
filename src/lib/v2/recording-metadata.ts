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
  const normalizedEvents = removeRepeatedTakes(demoEvents);
  const hasMeaningfulActions = normalizedEvents.some(
    (event) => event.type !== "navigation" && event.type !== "failure",
  );

  for (const de of normalizedEvents) {
    // 1. Calculate cursor focus coordinates
    let x = viewport.width / 2;
    let y = viewport.height / 2;
    const boundingBox = de.target?.bbox
      ? {
          x: de.target.bbox.x,
          y: de.target.bbox.y,
          width: de.target.bbox.width,
          height: de.target.bbox.height,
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
      typingDuration: de.type === "type" ? Math.max(800, de.durationMs ?? 1200) : undefined,
      duration: eventDuration(de),
      // V2 Metadata mappings
      semanticTargetInfo: de.target ? { role: de.target.role, text: de.target.text } : undefined,
      confidence: de.target?.confidence,
      demoStepId: de.demoStepId,
      visualIntent: de.visualIntent,
      dwellReason: de.dwellReason,
      zoomHint: de.zoomHint,
      scrollMetadata: de.scrollMetadata,
    });

    // 4. Record ActivitySegments for dead-time trimming
    // Active events define the windows of time where visual elements are in action.
    if (de.type === "navigation" && hasMeaningfulActions) {
      continue;
    }

    let duration = eventDuration(de) ?? 1000; // default active buffer
    if (de.type === "type") duration = Math.max(duration, 1200);
    else if (de.type === "wait" || de.type === "highlight") duration = de.durationMs || 1800;
    else if (de.type === "navigation") duration = Math.max(duration, 1800);
    else if (de.type === "scroll") duration = Math.max(duration, 1800);
    else if (de.type === "finish") duration = de.durationMs || 2500;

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

function eventDuration(event: DemoEvent): number | undefined {
  if (event.type === "scroll") return Math.max(event.durationMs ?? 0, 1400);
  if (event.type === "finish") return Math.max(event.durationMs ?? 0, 2500);
  return event.durationMs;
}

function removeRepeatedTakes(events: DemoEvent[]): DemoEvent[] {
  const ordered = [...events].sort((a, b) => a.timestampMs - b.timestampMs);
  const keep = ordered.map(() => true);
  const lastByKey = new Map<string, number>();

  ordered.forEach((event, index) => {
    const key = repeatKey(event);
    if (!key) return;

    const previousIndex = lastByKey.get(key);
    if (previousIndex !== undefined) {
      keep[previousIndex] = false;
    }
    lastByKey.set(key, index);
  });

  return ordered.filter((_, index) => keep[index]);
}

function repeatKey(event: DemoEvent): string | null {
  if (event.type !== "type" && event.type !== "click") return null;
  const targetText = normalizeText(event.target?.text);
  const targetRole = normalizeText(event.target?.role);
  const label = normalizeText(event.label).slice(0, 48);
  const stepId = event.demoStepId || "unknown-step";

  if (!targetText && !label) return null;
  return [event.type, stepId, targetRole, targetText || label].join("|");
}

function normalizeText(value?: string): string {
  return (value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9 ._/-]/g, "")
    .trim();
}
