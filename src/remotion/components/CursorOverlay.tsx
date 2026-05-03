import React from "react";
import { interpolate, useCurrentFrame, Easing } from "remotion";
import { ClickEvent } from "../types";
import { computeCursorState } from "../lib/cursorPath";

interface CursorOverlayProps {
  events: ClickEvent[];
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  recordingWidth: number;
  recordingHeight: number;
}

const CLICK_BOUNCE_DURATION_MS = 150;

// macOS arrow cursor SVG path
const CURSOR_SVG = `data:image/svg+xml,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <path d="M5 2l14 10-6.5 1.5L16 22l-3.5-1.5L9 14 4 18z" fill="black" stroke="white" stroke-width="1.5"/>
</svg>
`)}`;

// ─── Pure helper (callable with explicit currentMs) ────────────────

export interface CursorRenderState {
  x: number;
  y: number;
  visible: boolean;
  clickScale: number;
}

export function computeCursorRender(
  currentMs: number,
  events: ClickEvent[],
  viewportWidth: number,
  viewportHeight: number,
  recordingWidth: number,
  recordingHeight: number
): CursorRenderState {
  const cursor = computeCursorState(
    currentMs, events, viewportWidth, viewportHeight, recordingWidth, recordingHeight
  );

  if (!cursor.visible) {
    return { x: 0, y: 0, visible: false, clickScale: 1 };
  }

  // Click bounce effect
  const clickEvents = events.filter(e => e.type === "click" || e.type === "type");
  let clickScale = 1.0;
  for (let i = clickEvents.length - 1; i >= 0; i--) {
    const clickTime = clickEvents[i].timestamp;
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
          easing: Easing.bezier(0.34, 1.56, 0.64, 1),
        });
      }
      break;
    }
    if (clickTime <= currentMs) break;
  }

  return { x: cursor.x, y: cursor.y, visible: true, clickScale };
}

// ─── React component ───────────────────────────────────────────────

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

  const { x, y, visible, clickScale } = computeCursorRender(
    currentMs, events, viewportWidth, viewportHeight, recordingWidth, recordingHeight
  );

  if (!visible) return null;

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
          left: x - 4,
          top: y - 4,
          width: 24,
          height: 24,
          transform: `scale(${clickScale})`,
          transformOrigin: "4px 4px",
          filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.3))",
          willChange: "transform, left, top",
        }}
      />
    </div>
  );
};
