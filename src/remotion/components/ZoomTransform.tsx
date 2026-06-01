import React from "react";
import {
  interpolate,
  useCurrentFrame,
  Easing,
} from "remotion";
import { ActivitySegment, ClickEvent } from "../types";
import { computeCursorState } from "../lib/cursorPath";

interface ZoomTransformProps {
  events: ClickEvent[];
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  recordingWidth: number;
  recordingHeight: number;
  activitySegments?: ActivitySegment[];
  children: React.ReactNode;
}

// Zoom config
const CLICK_SCALE = 1.8;       // Zoom level for button clicks
const FORM_SCALE = 2.5;        // Zoom level for form fields — only the field visible
const MIN_SCALE = 1.0;
const ZOOM_OUT_MS = 1200;      // Ease out after action (slower for smoothness)
const ZOOM_DWELL_MS = 1200;    // Hold zoom after click/type for 1.2s pause

export const ZoomTransform: React.FC<ZoomTransformProps> = ({
  events,
  durationMs,
  viewportWidth,
  viewportHeight,
  recordingWidth,
  recordingHeight,
  activitySegments,
  children,
}) => {
  const frame = useCurrentFrame();
  const fps = 30;
  const currentMs = (frame / fps) * 1000;

  const cursor = computeCursorState(
    currentMs, events, viewportWidth, viewportHeight, recordingWidth, recordingHeight
  );

  // Map recording coords to content coords
  const mapX = (x: number) => (x / recordingWidth) * viewportWidth;
  const mapY = (y: number) => (y / recordingHeight) * viewportHeight;

  let scale = MIN_SCALE;
  let zoomCenterX = viewportWidth / 2;
  let zoomCenterY = viewportHeight / 2;

  // Helper: Calculate dynamic target zoom scale to fit the bounding box
  const getTargetZoom = (isType: boolean, boundingBox: { x: number; y: number; width: number; height: number } | undefined) => {
    if (!boundingBox) {
      return isType ? FORM_SCALE : CLICK_SCALE;
    }
    const bboxWidth = boundingBox.width;
    const bboxHeight = boundingBox.height;

    // Zoom to fit the bounding box with 100px horizontal and 60px vertical margins
    const fitWidthScale = (viewportWidth - 100) / bboxWidth;
    const fitHeightScale = (viewportHeight - 60) / bboxHeight;
    let targetScale = Math.min(fitWidthScale, fitHeightScale);

    // Clamp: min 1.0 (always zoom in if possible, but allow fitting big forms), max FORM_SCALE (2.5) for typing, CLICK_SCALE (1.8) for others
    const maxAllowedScale = isType ? FORM_SCALE : CLICK_SCALE;
    targetScale = Math.max(1.0, Math.min(maxAllowedScale, targetScale));
    return targetScale;
  };

  // ── Page transition zoom (click that caused navigation) ──
  const clickEvents = events.filter(e => e.type === "click" || e.type === "type" || e.type === "highlight");
  const lastEvent = clickEvents.length > 0
    ? clickEvents.slice().reverse().find(e => e.timestamp <= currentMs)
    : undefined;

  if (lastEvent?.causedNavigation) {
    const t = currentMs - lastEvent.timestamp;
    if (t < 300) {
      // Phase 1: existing click zoom (handled below)
    } else if (t < 800) {
      scale = interpolate(t, [300, 800], [CLICK_SCALE, 0.9], {
        easing: Easing.inOut(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      zoomCenterX = viewportWidth / 2;
      zoomCenterY = viewportHeight / 2;
    } else if (t < 1200) {
      scale = interpolate(t, [800, 1200], [0.9, 1.0], {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      zoomCenterX = viewportWidth / 2;
      zoomCenterY = viewportHeight / 2;
    }
    // After 1200ms, scale returns to MIN_SCALE (1.0) naturally
  }

  if (cursor.approaching && !(lastEvent?.causedNavigation && currentMs - lastEvent.timestamp < 1200)) {
    // ── Cursor is moving toward a target ──
    const targetScale = getTargetZoom(cursor.isTypeTarget, cursor.targetBoundingBox);

    if (cursor.movedFromCloseTarget) {
      // Moving from a nearby target (e.g. email → password field)
      // → Stay zoomed, LINEARLY pan the zoom center from previous target to next target
      // Also interpolate scale if the two targets have different zoom levels
      const clickEvents = events.filter(e => e.type === "click" || e.type === "type" || e.type === "highlight");
      // Find the last event before the current approaching target
      for (let i = clickEvents.length - 1; i >= 0; i--) {
        if (clickEvents[i].timestamp <= currentMs) {
          const lastEvt = clickEvents[i];
          let prevTargetX = mapX(lastEvt.x);
          let prevTargetY = mapY(lastEvt.y);

          if (lastEvt.boundingBox) {
            prevTargetX = mapX(lastEvt.boundingBox.x) + mapX(lastEvt.boundingBox.width) / 2;
            prevTargetY = mapY(lastEvt.boundingBox.y) + mapY(lastEvt.boundingBox.height) / 2;
          }

          const lastMappedBBox = lastEvt.boundingBox ? {
            x: mapX(lastEvt.boundingBox.x),
            y: mapY(lastEvt.boundingBox.y),
            width: mapX(lastEvt.boundingBox.width),
            height: mapY(lastEvt.boundingBox.height),
          } : undefined;
          const prevScale = getTargetZoom(lastEvt.type === "type", lastMappedBBox);
          
          // Interpolate both position AND scale
          zoomCenterX = interpolate(cursor.approachProgress, [0, 1], [prevTargetX, cursor.targetX]);
          zoomCenterY = interpolate(cursor.approachProgress, [0, 1], [prevTargetY, cursor.targetY]);
          scale = interpolate(cursor.approachProgress, [0, 1], [prevScale, targetScale]);
          break;
        }
      }
    } else {
      // Normal approach: zoom in proportionally as cursor approaches
      scale = MIN_SCALE + (targetScale - MIN_SCALE) * cursor.approachProgress;
      zoomCenterX = cursor.targetX;
      zoomCenterY = cursor.targetY;
    }
  } else if (cursor.visible) {
    // ── Cursor is stationary at a target (just clicked, typing, or highlighting) ──
    const clickEvents = events.filter(e => e.type === "click" || e.type === "type" || e.type === "highlight");

    for (let i = clickEvents.length - 1; i >= 0; i--) {
      const evt = clickEvents[i];
      if (evt.timestamp <= currentMs) {
        const mappedBBox = evt.boundingBox ? {
          x: mapX(evt.boundingBox.x),
          y: mapY(evt.boundingBox.y),
          width: mapX(evt.boundingBox.width),
          height: mapY(evt.boundingBox.height),
        } : undefined;
        const targetScale = getTargetZoom(evt.type === "type", mappedBBox);
        const dwellMs = evt.type === "highlight" && evt.duration ? evt.duration : ZOOM_DWELL_MS;

        if (evt.type === "type" && evt.typingDuration) {
          // ── Typing event: stay zoomed during entire typing duration ──
          const typingStartMs = evt.timestamp + 350; // Typing starts ~350ms after focus click settles
          const typingEnd = typingStartMs + evt.typingDuration;
          const dwellEnd = typingEnd + ZOOM_DWELL_MS; // 1.2s pause after typing

          if (currentMs < dwellEnd) {
            // Still typing or in post-typing dwell — stay zoomed
            scale = targetScale;
            if (evt.boundingBox) {
              zoomCenterX = mapX(evt.boundingBox.x) + mapX(evt.boundingBox.width) / 2;
              zoomCenterY = mapY(evt.boundingBox.y) + mapY(evt.boundingBox.height) / 2;
            } else {
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            }
          } else {
            // Dwell done — zoom out only if next target isn't close
            if (cursor.nextTargetIsClose) {
              // Next field is nearby — stay zoomed, don't zoom out
              scale = targetScale;
              if (evt.boundingBox) {
                zoomCenterX = mapX(evt.boundingBox.x) + mapX(evt.boundingBox.width) / 2;
                zoomCenterY = mapY(evt.boundingBox.y) + mapY(evt.boundingBox.height) / 2;
              } else {
                zoomCenterX = mapX(evt.x);
                zoomCenterY = mapY(evt.y);
              }
            } else {
              const zoomOutEnd = dwellEnd + ZOOM_OUT_MS;
              const progress = interpolate(
                currentMs,
                [dwellEnd, zoomOutEnd],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
              );
              scale = MIN_SCALE + (targetScale - MIN_SCALE) * progress;
              if (evt.boundingBox) {
                zoomCenterX = mapX(evt.boundingBox.x) + mapX(evt.boundingBox.width) / 2;
                zoomCenterY = mapY(evt.boundingBox.y) + mapY(evt.boundingBox.height) / 2;
              } else {
                zoomCenterX = mapX(evt.x);
                zoomCenterY = mapY(evt.y);
              }
            }
          }
        } else {
          // ── Click or highlight event: dwell then zoom out ──
          const dwellEnd = evt.timestamp + dwellMs;

          if (currentMs < dwellEnd) {
            scale = targetScale;
            if (evt.boundingBox) {
              zoomCenterX = mapX(evt.boundingBox.x) + mapX(evt.boundingBox.width) / 2;
              zoomCenterY = mapY(evt.boundingBox.y) + mapY(evt.boundingBox.height) / 2;
            } else {
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            }
          } else {
            // Dwell done — zoom out only if next target isn't close
            if (cursor.nextTargetIsClose) {
              // Next field is nearby — stay zoomed, don't zoom out
              scale = targetScale;
              if (evt.boundingBox) {
                zoomCenterX = mapX(evt.boundingBox.x) + mapX(evt.boundingBox.width) / 2;
                zoomCenterY = mapY(evt.boundingBox.y) + mapY(evt.boundingBox.height) / 2;
              } else {
                zoomCenterX = mapX(evt.x);
                zoomCenterY = mapY(evt.y);
              }
            } else {
              const zoomOutEnd = dwellEnd + ZOOM_OUT_MS;
              const progress = interpolate(
                currentMs,
                [dwellEnd, zoomOutEnd],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
              );
              scale = MIN_SCALE + (targetScale - MIN_SCALE) * progress;
              if (evt.boundingBox) {
                zoomCenterX = mapX(evt.boundingBox.x) + mapX(evt.boundingBox.width) / 2;
                zoomCenterY = mapY(evt.boundingBox.y) + mapY(evt.boundingBox.height) / 2;
              } else {
                zoomCenterX = mapX(evt.x);
                zoomCenterY = mapY(evt.y);
              }
            }
          }
        }
        break; // only process the most recent action
      }
    }
  }

  // ── Zoom-hold during streaming / waitFor activity segments ──
  const currentActivity = activitySegments?.find(
    (s) => currentMs >= s.startMs && currentMs <= s.endMs
  );
  if (
    currentActivity &&
    (currentActivity.label.startsWith("waitFor") || currentActivity.label.startsWith("streaming"))
  ) {
    const focus = events
      .filter(
        (e) =>
          e.timestamp <= currentActivity.startMs &&
          (e.type === "click" || e.type === "type" || e.type === "highlight")
      )
      .sort((a, b) => b.timestamp - a.timestamp)[0];
    if (focus) {
      const focusMappedBBox = focus.boundingBox ? {
        x: mapX(focus.boundingBox.x),
        y: mapY(focus.boundingBox.y),
        width: mapX(focus.boundingBox.width),
        height: mapY(focus.boundingBox.height),
      } : undefined;
      scale = getTargetZoom(focus.type === "type", focusMappedBBox);
      if (focus.type === "type" && focus.boundingBox) {
        zoomCenterX = mapX(focus.boundingBox.x) + mapX(focus.boundingBox.width) / 2;
        zoomCenterY = mapY(focus.boundingBox.y) + mapY(focus.boundingBox.height) / 2;
      } else if (focus.boundingBox) {
        zoomCenterX = mapX(focus.boundingBox.x) + mapX(focus.boundingBox.width) / 2;
        zoomCenterY = mapY(focus.boundingBox.y) + mapY(focus.boundingBox.height) / 2;
      } else {
        zoomCenterX = mapX(focus.x);
        zoomCenterY = mapY(focus.y);
      }
      const progress =
        (currentMs - currentActivity.startMs) /
        Math.max(1, currentActivity.endMs - currentActivity.startMs);
      zoomCenterY += progress * 100;
    }
  }

  scale = Math.max(MIN_SCALE, Math.min(FORM_SCALE, scale));

  // ── Zoom motion blur (lightweight) ────────────────────────────
  // Estimate blur from approach/dwell progress without extra computation.
  // Blur is strongest at the START of zoom transitions (fast movement).
  let motionBlur = 0;
  if (cursor.approaching) {
    // Zoom-in: blur strongest at start of approach, fades as it settles
    const speed = cursor.approachProgress < 0.3 ? (0.3 - cursor.approachProgress) / 0.3 : 0;
    motionBlur = speed * 2.5;
  } else if (cursor.visible && scale > MIN_SCALE + 0.05) {
    // Check if we're in the zoom-out phase (scale decreasing toward 1.0)
    // Approximate by checking if scale is close to MIN_SCALE
    const distFromMin = (scale - MIN_SCALE) / (CLICK_SCALE - MIN_SCALE);
    if (distFromMin < 0.3) {
      motionBlur = (0.3 - distFromMin) / 0.3 * 2.0;
    }
  }

  // Calculate transform: zoom toward the target point
  const translateX = (1 - scale) * zoomCenterX;
  const translateY = (1 - scale) * zoomCenterY;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div
        style={{
          transform: `scale(${scale}) translate(${translateX / scale}px, ${translateY / scale}px)`,
          transformOrigin: "0 0",
          width: "100%",
          height: "100%",
          willChange: "transform",
          filter: motionBlur > 0.15 ? `blur(${motionBlur.toFixed(1)}px)` : "none",
        }}
      >
        {children}
      </div>
    </div>
  );
};
