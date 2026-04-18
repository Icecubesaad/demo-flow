import React from "react";
import {
  interpolate,
  useCurrentFrame,
  Easing,
} from "remotion";
import { ClickEvent } from "../types";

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
const ZOOM_IN_START_MS = 300; // Start zooming before click
const ZOOM_IN_PEAK_MS = 0; // Peak at click time
const ZOOM_OUT_DURATION_MS = 800; // Ease out after click
const MAX_SCALE = 2.0;
const MIN_SCALE = 1.0;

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

  // Filter to click events only (events with meaningful positions)
  const clickEvents = events.filter(
    (e) =>
      e.x > 0 &&
      e.y > 0 &&
      !e.label?.startsWith("navigate") &&
      !e.label?.startsWith("screenshot")
  );

  // Calculate current zoom state
  let scale = MIN_SCALE;
  let translateX = 0;
  let translateY = 0;

  for (const click of clickEvents) {
    const clickMs = click.timestamp;

    // Zoom-in phase: starts ZOOM_IN_START_MS before click
    const zoomInStart = clickMs - ZOOM_IN_START_MS;
    // Zoom-out phase: starts at click, lasts ZOOM_OUT_DURATION_MS
    const zoomOutEnd = clickMs + ZOOM_OUT_DURATION_MS;

    if (currentMs >= zoomInStart && currentMs < clickMs) {
      // Zooming IN — decelerate easing
      const progress = interpolate(
        currentMs,
        [zoomInStart, clickMs],
        [0, 1],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.25, 0.1, 0.25, 1), // Decelerate
        }
      );
      scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * progress;

      // Normalize click position using recording viewport, then map to content area
      const contentX = (click.x / recordingWidth) * viewportWidth;
      const contentY = (click.y / recordingHeight) * viewportHeight;
      const normalizedX = (contentX / viewportWidth - 0.5) * 2;
      const normalizedY = (contentY / viewportHeight - 0.5) * 2;
      translateX = -normalizedX * (viewportWidth / 2) * (scale - 1) * 0.5;
      translateY = -normalizedY * (viewportHeight / 2) * (scale - 1) * 0.5;
      break;
    } else if (currentMs >= clickMs && currentMs < zoomOutEnd) {
      // Zooming OUT — overshoot-settle easing
      const progress = interpolate(
        currentMs,
        [clickMs, zoomOutEnd],
        [1, 0],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.34, 1.56, 0.64, 1), // Overshoot settle
        }
      );
      scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * progress;

      const contentX = (click.x / recordingWidth) * viewportWidth;
      const contentY = (click.y / recordingHeight) * viewportHeight;
      const normalizedX = (contentX / viewportWidth - 0.5) * 2;
      const normalizedY = (contentY / viewportHeight - 0.5) * 2;
      translateX = -normalizedX * (viewportWidth / 2) * (scale - 1) * 0.5;
      translateY = -normalizedY * (viewportHeight / 2) * (scale - 1) * 0.5;
      break;
    }
  }

  // Clamp scale
  scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));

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
          transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
          transformOrigin: "center center",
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
