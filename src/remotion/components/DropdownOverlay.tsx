import React from "react";
import {
  useCurrentFrame,
  interpolate,
  Easing,
} from "remotion";
import { ClickEvent } from "../types";

interface DropdownOverlayProps {
  events: ClickEvent[];
  durationMs: number;
  viewportWidth: number;
  viewportHeight: number;
  recordingWidth: number;
  recordingHeight: number;
}

const OPTION_HEIGHT = 36;
const DROPDOWN_PADDING = 6;
const DROPDOWN_WIDTH = 220;
const DROPDOWN_MAX_OPTIONS = 8;

/**
 * Renders a simulated premium dropdown menu overlay during select events.
 * The dropdown appears at the select element's coordinates and animates
 * open → highlight selected → close.
 */
export const DropdownOverlay: React.FC<DropdownOverlayProps> = ({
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

  const mapX = (x: number) => (x / recordingWidth) * viewportWidth;
  const mapY = (y: number) => (y / recordingHeight) * viewportHeight;

  // Find active select events
  const selectEvents = events.filter(
    (e) => e.type === "select" && e.options && e.options.length > 0
  );

  if (selectEvents.length === 0) return null;

  // Find the active select event at current time
  let activeEvent: ClickEvent | null = null;
  for (const evt of selectEvents) {
    const selectDur = evt.selectDuration || 1200;
    const animStart = evt.timestamp;
    const animEnd = evt.timestamp + selectDur;
    if (currentMs >= animStart && currentMs <= animEnd) {
      activeEvent = evt;
      break;
    }
  }

  if (!activeEvent || !activeEvent.options) return null;

  const selectDur = activeEvent.selectDuration || 1200;
  const localMs = currentMs - activeEvent.timestamp;
  const options = activeEvent.options.slice(0, DROPDOWN_MAX_OPTIONS);
  const selectedIdx = options.findIndex(
    (opt) => opt === activeEvent!.selectedValue
  );

  // Animation phases:
  // 0-150ms: dropdown slides down and fades in
  // 150ms-400ms: option highlight sweeps to the selected option
  // 400ms-(end-200ms): hold
  // (end-200ms)-end: dropdown fades out

  const fadeInPhase = 150;
  const highlightPhase = 400;
  const fadeOutStart = selectDur - 200;

  // Overall dropdown opacity
  const opacity = interpolate(
    localMs,
    [0, fadeInPhase, fadeOutStart, selectDur],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    }
  );

  // Scale (slide-down effect)
  const scaleY = interpolate(
    localMs,
    [0, fadeInPhase],
    [0.8, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
  );

  // Highlight progress — which option is highlighted
  const highlightProgress = interpolate(
    localMs,
    [fadeInPhase, highlightPhase],
    [0, selectedIdx >= 0 ? selectedIdx : 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }
  );

  const dropdownHeight = options.length * OPTION_HEIGHT + DROPDOWN_PADDING * 2;

  // Position: dropdown appears below the select element
  const rawX = mapX(activeEvent.x);
  const rawY = mapY(activeEvent.y);

  // Clamp X so dropdown doesn't go off the right edge
  let dropdownX = rawX - DROPDOWN_WIDTH / 2;
  dropdownX = Math.max(8, Math.min(viewportWidth - DROPDOWN_WIDTH - 8, dropdownX));
  // Position below the element with a small offset
  let dropdownY = rawY + 18;
  // If it would overflow the bottom, show it above
  if (dropdownY + dropdownHeight > viewportHeight - 8) {
    dropdownY = rawY - dropdownHeight - 8;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: dropdownX,
        top: dropdownY,
        width: DROPDOWN_WIDTH,
        opacity,
        transform: `scaleY(${scaleY})`,
        transformOrigin: "top center",
        pointerEvents: "none",
        zIndex: 9999,
      }}
    >
      {/* Dropdown container */}
      <div
        style={{
          background: "rgba(24, 24, 38, 0.92)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          borderRadius: 10,
          border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow:
            "0 8px 32px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255,255,255,0.06)",
          padding: `${DROPDOWN_PADDING}px 0`,
          overflow: "hidden",
        }}
      >
        {options.map((option, idx) => {
          // Determine if this option is currently highlighted
          const highlightDist = Math.abs(idx - highlightProgress);
          const isHighlighted = highlightDist < 0.6;
          const highlightOpacity = isHighlighted
            ? interpolate(highlightDist, [0, 0.6], [1, 0], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 0;

          const isSelected = idx === selectedIdx;

          return (
            <div
              key={idx}
              style={{
                height: OPTION_HEIGHT,
                display: "flex",
                alignItems: "center",
                padding: "0 14px",
                position: "relative",
                cursor: "default",
              }}
            >
              {/* Highlight background */}
              <div
                style={{
                  position: "absolute",
                  inset: "2px 6px",
                  borderRadius: 6,
                  background: `rgba(99, 132, 255, ${highlightOpacity * 0.35})`,
                  transition: "background 80ms ease",
                }}
              />
              {/* Option text */}
              <span
                style={{
                  position: "relative",
                  zIndex: 1,
                  color: isSelected
                    ? "#8ba4ff"
                    : highlightOpacity > 0.3
                      ? "#e8ecff"
                      : "rgba(220, 220, 240, 0.85)",
                  fontSize: 13,
                  fontWeight: isSelected ? 600 : 400,
                  fontFamily:
                    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                  letterSpacing: 0.1,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: DROPDOWN_WIDTH - 44,
                }}
              >
                {option}
              </span>
              {/* Check mark for selected */}
              {isSelected && localMs > highlightPhase && (
                <span
                  style={{
                    position: "absolute",
                    right: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#8ba4ff",
                    fontSize: 14,
                    fontWeight: 700,
                    opacity: interpolate(
                      localMs,
                      [highlightPhase, highlightPhase + 150],
                      [0, 1],
                      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                    ),
                  }}
                >
                  ✓
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
