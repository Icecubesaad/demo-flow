import React from "react";
import { interpolate, useCurrentFrame, Easing } from "remotion";
import { ClickEvent } from "../types";

interface CursorOverlayProps {
  events: ClickEvent[];
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  recordingWidth: number;
  recordingHeight: number;
}

const CURSOR_MOVE_DURATION_MS = 800; // Cursor takes 800ms to reach target
const CLICK_BOUNCE_DURATION_MS = 150;

// macOS arrow cursor SVG path
const CURSOR_SVG = `data:image/svg+xml,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <path d="M5 2l14 10-6.5 1.5L16 22l-3.5-1.5L9 14 4 18z" fill="black" stroke="white" stroke-width="1.5"/>
</svg>
`)}`;

export const CursorOverlay: React.FC<CursorOverlayProps> = ({
  events,
  durationMs,
  viewportWidth,
  viewportHeight,
  recordingWidth,
  recordingHeight,
}) => {
  const frame = useCurrentFrame();
  const fps = 30;
  const currentMs = (frame / fps) * 1000;

  // Filter to events with positions (clicks and types)
  const clickEvents = events.filter(
    (e) =>
      e.x > 0 &&
      e.y > 0 &&
      !e.label?.startsWith("navigate") &&
      !e.label?.startsWith("screenshot") &&
      !e.label?.startsWith("scroll")
  );

  if (clickEvents.length === 0) {
    return null;
  }

  // Map recording coords to content coords
  const mapX = (x: number) => (x / recordingWidth) * viewportWidth;
  const mapY = (y: number) => (y / recordingHeight) * viewportHeight;

  // Calculate cursor position
  let cursorX = mapX(clickEvents[0].x);
  let cursorY = mapY(clickEvents[0].y);
  let clickScale = 1.0;
  let cursorVisible = false;

  // Find the last click that has already happened
  let lastClickIndex = -1;
  for (let i = clickEvents.length - 1; i >= 0; i--) {
    if (clickEvents[i].timestamp <= currentMs) {
      lastClickIndex = i;
      cursorX = mapX(clickEvents[i].x);
      cursorY = mapY(clickEvents[i].y);
      cursorVisible = true;
      break;
    }
  }

  // If there's a next click, animate cursor toward it
  const nextClickIndex = lastClickIndex + 1;
  if (nextClickIndex < clickEvents.length) {
    const nextClick = clickEvents[nextClickIndex];
    const moveStartTime = nextClick.timestamp - CURSOR_MOVE_DURATION_MS;

    if (currentMs >= moveStartTime && currentMs < nextClick.timestamp) {
      cursorVisible = true;
      const fromX = lastClickIndex >= 0 ? mapX(clickEvents[lastClickIndex].x) : viewportWidth / 2;
      const fromY = lastClickIndex >= 0 ? mapY(clickEvents[lastClickIndex].y) : viewportHeight / 2;
      const toX = mapX(nextClick.x);
      const toY = mapY(nextClick.y);

      const progress = interpolate(
        currentMs,
        [moveStartTime, nextClick.timestamp],
        [0, 1],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.25, 0.1, 0.25, 1), // Smooth decelerate
        }
      );

      // Quadratic Bézier curve for natural cursor arc
      const midX = (fromX + toX) / 2 + (toY - fromY) * 0.12;
      const midY = (fromY + toY) / 2 - (toX - fromX) * 0.12;

      const t = progress;
      const oneMinusT = 1 - t;
      cursorX = oneMinusT * oneMinusT * fromX + 2 * oneMinusT * t * midX + t * t * toX;
      cursorY = oneMinusT * oneMinusT * fromY + 2 * oneMinusT * t * midY + t * t * toY;
    } else if (currentMs < moveStartTime) {
      // Cursor hasn't started moving yet — show at last position
      if (lastClickIndex >= 0) {
        cursorVisible = true;
      }
    }
  }

  // Click bounce effect
  if (lastClickIndex >= 0) {
    const clickTime = clickEvents[lastClickIndex].timestamp;
    const timeSinceClick = currentMs - clickTime;

    if (timeSinceClick >= 0 && timeSinceClick < CLICK_BOUNCE_DURATION_MS) {
      const bounceProgress = timeSinceClick / CLICK_BOUNCE_DURATION_MS;
      if (bounceProgress < 0.4) {
        clickScale = interpolate(bounceProgress, [0, 0.4], [1.0, 0.82], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      } else {
        clickScale = interpolate(bounceProgress, [0.4, 1.0], [0.82, 1.0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.34, 1.56, 0.64, 1), // Overshoot settle
        });
      }
    }
  }

  if (!cursorVisible) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 100,
      }}
    >
      <img
        src={CURSOR_SVG}
        alt="cursor"
        style={{
          position: "absolute",
          left: cursorX - 4,
          top: cursorY - 4,
          width: 24 * clickScale,
          height: 24 * clickScale,
          transform: `scale(${clickScale})`,
          transformOrigin: "4px 4px",
          filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.3))",
          willChange: "transform, left, top",
        }}
      />
    </div>
  );
};
