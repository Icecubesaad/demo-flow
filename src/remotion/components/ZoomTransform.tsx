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
const FORM_SCALE = 1.5;        // Zoom level for form fields — enough to see the whole field
const MIN_SCALE = 1.0;
const ZOOM_OUT_MS = 500;       // Ease out after action
const ZOOM_DWELL_MS = 200;     // Hold zoom after click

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

    if (cursor.currentTargetType === "type" || (cursor.currentTargetType === "click" && cursor.nextTargetIsClose)) {
      // Already zoomed in from a previous form field, and next target is close
      // → Stay zoomed, follow the cursor movement (pan the zoom center)
      scale = targetScale;
      zoomCenterX = cursor.x; // follow cursor position
      zoomCenterY = cursor.y;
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

          if (currentMs < typingEnd) {
            // Still typing — stay zoomed on the field (no pan-right)
            scale = targetScale;
            zoomCenterX = mapX(evt.x);
            zoomCenterY = mapY(evt.y);
          } else {
            // Typing done — zoom out only if next target isn't close
            if (cursor.nextTargetIsClose) {
              // Next field is nearby — stay zoomed, don't zoom out
              scale = FORM_SCALE;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            } else {
              const zoomOutEnd = typingEnd + ZOOM_OUT_MS;
              const progress = interpolate(
                currentMs,
                [typingEnd, zoomOutEnd],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.25, 0.1, 0.25, 1) }
              );
              scale = MIN_SCALE + (targetScale - MIN_SCALE) * progress;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            }
          }
        } else {
          // ── Click event: dwell then zoom out ──
          const dwellEnd = evt.timestamp + ZOOM_DWELL_MS;
          const zoomOutEnd = dwellEnd + ZOOM_OUT_MS;

          if (currentMs < dwellEnd) {
            scale = targetScale;
            zoomCenterX = mapX(evt.x);
            zoomCenterY = mapY(evt.y);
          } else if (currentMs < zoomOutEnd) {
            // Zoom out only if next target isn't close
            if (cursor.nextTargetIsClose) {
              scale = targetScale;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            } else {
              const progress = interpolate(
                currentMs,
                [dwellEnd, zoomOutEnd],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.25, 0.1, 0.25, 1) }
              );
              scale = MIN_SCALE + (targetScale - MIN_SCALE) * progress;
              zoomCenterX = mapX(evt.x);
              zoomCenterY = mapY(evt.y);
            }
          }
        }
        break;
      }
    }
  }

  scale = Math.max(MIN_SCALE, Math.min(CLICK_SCALE, scale));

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
        }}
      >
        {children}
      </div>
    </div>
  );
};
