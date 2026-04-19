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
const ZOOM_APPROACH_MS = 600;   // Zoom in as cursor approaches
const ZOOM_DWELL_MS = 200;      // Hold zoom after click
const ZOOM_OUT_MS = 500;        // Ease out after dwell/typing
const TYPING_PAN_MS = 300;      // Pan right during first part of typing
const MAX_SCALE = 1.8;
const MIN_SCALE = 1.0;
const PAN_RIGHT_PX = 60;        // How far to pan right during typing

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

  // Only zoom for click/type events
  const clickEvents = events.filter(
    (e) =>
      e.x > 0 &&
      e.y > 0 &&
      !e.label?.startsWith("navigate") &&
      !e.label?.startsWith("screenshot") &&
      !e.label?.startsWith("scroll")
  );

  // Map recording coords to content coords
  const mapX = (x: number) => (x / recordingWidth) * viewportWidth;
  const mapY = (y: number) => (y / recordingHeight) * viewportHeight;

  let scale = MIN_SCALE;
  let zoomCenterX = viewportWidth / 2;
  let zoomCenterY = viewportHeight / 2;

  for (const click of clickEvents) {
    const clickMs = click.timestamp;
    const approachStart = clickMs - ZOOM_APPROACH_MS;
    const isTypeEvent = click.type === "type";
    const typingDuration = click.typingDuration || 0;

    if (currentMs >= approachStart && currentMs < clickMs) {
      // Zooming IN as cursor approaches
      const progress = interpolate(
        currentMs,
        [approachStart, clickMs],
        [0, 1],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        }
      );
      scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * progress;
      zoomCenterX = mapX(click.x);
      zoomCenterY = mapY(click.y);
      break;
    } else if (currentMs >= clickMs) {
      if (isTypeEvent) {
        // For type events: stay zoomed in during entire typing duration
        const typingEnd = clickMs + typingDuration;
        const zoomOutStart = typingEnd;
        const zoomOutEnd = zoomOutStart + ZOOM_OUT_MS;

        if (currentMs < typingEnd) {
          // Typing in progress — stay zoomed, pan right slightly
          scale = MAX_SCALE;
          // Pan right as text fills the input
          const panProgress = interpolate(
            currentMs,
            [clickMs, Math.min(clickMs + TYPING_PAN_MS, typingEnd)],
            [0, 1],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.25, 0.1, 0.25, 1),
            }
          );
          zoomCenterX = mapX(click.x) + PAN_RIGHT_PX * panProgress;
          zoomCenterY = mapY(click.y);
          break;
        } else if (currentMs < zoomOutEnd) {
          // Zooming out after typing
          const progress = interpolate(
            currentMs,
            [zoomOutStart, zoomOutEnd],
            [1, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.25, 0.1, 0.25, 1),
            }
          );
          scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * progress;
          zoomCenterX = mapX(click.x) + PAN_RIGHT_PX;
          zoomCenterY = mapY(click.y);
          break;
        }
      } else {
        // For click events: dwell then zoom out
        const dwellEnd = clickMs + ZOOM_DWELL_MS;
        const zoomOutEnd = dwellEnd + ZOOM_OUT_MS;

        if (currentMs < dwellEnd) {
          scale = MAX_SCALE;
          zoomCenterX = mapX(click.x);
          zoomCenterY = mapY(click.y);
          break;
        } else if (currentMs < zoomOutEnd) {
          const progress = interpolate(
            currentMs,
            [dwellEnd, zoomOutEnd],
            [1, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.25, 0.1, 0.25, 1),
            }
          );
          scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * progress;
          zoomCenterX = mapX(click.x);
          zoomCenterY = mapY(click.y);
          break;
        }
      }
    }
  }

  scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));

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
