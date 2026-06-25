import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { ClickEvent } from "../types";
import { computeCursorRender, CursorRenderState } from "./CursorOverlay";

interface BlurredCursorLayerProps {
  events: ClickEvent[];
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  recordingWidth: number;
  recordingHeight: number;
}

// macOS arrow cursor SVG path (same as CursorOverlay)
const CURSOR_SVG = `data:image/svg+xml,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <path d="M5 2l14 10-6.5 1.5L16 22l-3.5-1.5L9 14 4 18z" fill="black" stroke="white" stroke-width="1.5"/>
</svg>
`)}`;

const SAMPLES = Number(process.env.DEMOFLOW_MOTION_BLUR_SAMPLES ?? "4");

/**
 * Motion-blurred cursor layer. Renders the cursor N times per frame
 * at slightly different sub-frame times, each at opacity 1/N.
 * This produces a natural motion blur trail during fast cursor moves.
 *
 * When SAMPLES=1, behaves identically to CursorOverlay (no blur).
 */
export const BlurredCursorLayer: React.FC<BlurredCursorLayerProps> = ({
  events,
  viewportWidth,
  viewportHeight,
  recordingWidth,
  recordingHeight,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameDurationMs = 1000 / fps;

  // Compute sub-frame sample times
  const sampleTimes: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = (frame - 0.5 + (i + 0.5) / SAMPLES) * frameDurationMs;
    sampleTimes.push(t);
  }

  // Compute cursor state at each sub-frame time
  const states: CursorRenderState[] = sampleTimes.map((ms) =>
    computeCursorRender(ms, events, viewportWidth, viewportHeight, recordingWidth, recordingHeight)
  );

  // If no sample is visible, return nothing
  const anyVisible = states.some((s) => s.visible);
  if (!anyVisible) return null;

  const opacity = 1 / SAMPLES;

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
      {states.map((state, idx) => {
        if (!state.visible) return null;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={idx}
            src={CURSOR_SVG}
            alt=""
            style={{
              position: "absolute",
              left: state.x - 4,
              top: state.y - 4,
              width: 24,
              height: 24,
              transform: `scale(${state.clickScale})`,
              transformOrigin: "4px 4px",
              filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.3))",
              opacity,
              willChange: "transform, left, top, opacity",
            }}
          />
        );
      })}
    </div>
  );
};
