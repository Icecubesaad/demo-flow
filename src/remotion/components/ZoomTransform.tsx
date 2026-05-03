import React from "react";
import {
  interpolate,
  useCurrentFrame,
  Easing,
} from "remotion";
import { ClickEvent } from "../types";
import { computeCursorState } from "../lib/cursorPath";

interface ZoomTransformProps {
  events: ClickEvent[];
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  recordingWidth: number;
  recordingHeight: number;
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

  if (cursor.approaching) {
    // ── Cursor is moving toward a target ──
    const targetScale = cursor.isTypeTarget ? FORM_SCALE : CLICK_SCALE;

    if (cursor.movedFromCloseTarget) {
      // Moving from a nearby target (e.g. email → password field)
      // → Stay zoomed, LINEARLY pan the zoom center from previous target to next target
      // Also interpolate scale if the two targets have different zoom levels
      const clickEvents = events.filter(e => e.type === "click" || e.type === "type");
      // Find the last event before the current approaching target
      for (let i = clickEvents.length - 1; i >= 0; i--) {
        if (clickEvents[i].timestamp <= currentMs) {
          const prevTargetX = mapX(clickEvents[i].x);
          const prevTargetY = mapY(clickEvents[i].y);
          const prevScale = clickEvents[i].type === "type" ? FORM_SCALE : CLICK_SCALE;
          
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
    // ── Cursor is stationary at a target (just clicked or typing) ──
    const clickEvents = events.filter(e => e.type === "click" || e.type === "type");

    for (let i = clickEvents.length - 1; i >= 0; i--) {
      const evt = clickEvents[i];
      if (evt.timestamp <= currentMs) {
        const targetScale = evt.type === "type" ? FORM_SCALE : CLICK_SCALE;

        if (evt.type === "type" && evt.typingDuration) {
          // ── Typing event: stay zoomed during entire typing duration ──
          const typingEnd = evt.timestamp + evt.typingDuration;
          const dwellEnd = typingEnd + ZOOM_DWELL_MS; // 1s pause after typing

          if (currentMs < dwellEnd) {
            // Still typing or in post-typing dwell — stay zoomed
            scale = targetScale;
            zoomCenterX = mapX(evt.x);
            zoomCenterY = mapY(evt.y);
          } else {
            // Dwell done — zoom out only if next target isn't close
            if (cursor.nextTargetIsClose) {
              // Next field is nearby — stay zoomed, don't zoom out
              scale = targetScale;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            } else {
              const zoomOutEnd = dwellEnd + ZOOM_OUT_MS;
              const progress = interpolate(
                currentMs,
                [dwellEnd, zoomOutEnd],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
              );
              scale = MIN_SCALE + (targetScale - MIN_SCALE) * progress;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            }
          }
        } else {
          // ── Click event: dwell then zoom out ──
          const dwellEnd = evt.timestamp + ZOOM_DWELL_MS; // 1.2s pause after click

          if (currentMs < dwellEnd) {
            scale = targetScale;
            zoomCenterX = mapX(evt.x);
            zoomCenterY = mapY(evt.y);
          } else {
            // Dwell done — zoom out only if next target isn't close
            if (cursor.nextTargetIsClose) {
              // Next field is nearby — stay zoomed, don't zoom out
              scale = targetScale;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            } else {
              const zoomOutEnd = dwellEnd + ZOOM_OUT_MS;
              const progress = interpolate(
                currentMs,
                [dwellEnd, zoomOutEnd],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
              );
              scale = MIN_SCALE + (targetScale - MIN_SCALE) * progress;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            }
          }
        }
        break; // only process the most recent action
      }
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
