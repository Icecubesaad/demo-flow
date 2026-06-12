import { interpolate, Easing } from "remotion";
import { ClickEvent } from "../types";

/**
 * Computed cursor state at a given point in time.
 * Used by both CursorOverlay (to render the cursor) and
 * ZoomTransform (to follow the cursor's approach toward targets).
 */
export interface CursorState {
  x: number; // current cursor X in content coords
  y: number; // current cursor Y in content coords
  visible: boolean;
  approaching: boolean; // true when cursor is moving toward a target
  approachProgress: number; // 0 = just started moving, 1 = arrived at target
  targetX: number; // target X in content coords (meaningful when approaching)
  targetY: number; // target Y in content coords (meaningful when approaching)
  isTypeTarget: boolean; // target is a type event (zoom should stay longer)
  typingDuration: number; // ms of typing (for zoom to persist)
  nextTargetIsClose: boolean; // next target is nearby — don't zoom out
  currentTargetType: "click" | "type" | "highlight" | "select" | "hover" | null; // type of the current stationary target
  movedFromCloseTarget: boolean; // cursor moved from a nearby previous target — stay zoomed
  targetBoundingBox?: { x: number; y: number; width: number; height: number }; // target bounding box in content coords
}

// How long the cursor takes to move from one point to the next
const CURSOR_MOVE_DURATION_MS = 700;

// Pixel threshold (in RECORDING coords) — if next target is within this distance,
// don't zoom out between them (e.g. email → password fields)
const CLOSE_TARGET_THRESHOLD_PX = 400;

export function computeCursorState(
  currentMs: number,
  events: ClickEvent[],
  viewportWidth: number,
  viewportHeight: number,
  recordingWidth: number,
  recordingHeight: number
): CursorState {
  const mapX = (x: number) => (x / recordingWidth) * viewportWidth;
  const mapY = (y: number) => (y / recordingHeight) * viewportHeight;

  // Only click/type/highlight/hover events have meaningful cursor positions
  const targets = events.filter(
    (e) => e.type === "click" || e.type === "type" || e.type === "highlight" || e.type === "hover"
  );

  const defaultState: CursorState = {
    x: viewportWidth / 2,
    y: viewportHeight / 2,
    visible: false,
    approaching: false,
    approachProgress: 0,
    targetX: 0,
    targetY: 0,
    isTypeTarget: false,
    typingDuration: 0,
    nextTargetIsClose: false,
    currentTargetType: null,
    movedFromCloseTarget: false,
  };

  if (targets.length === 0) return defaultState;

  // ── Before any target: cursor may be moving toward the first one ──
  const firstTarget = targets[0];
  const firstMoveStart = firstTarget.timestamp - CURSOR_MOVE_DURATION_MS;

  if (currentMs < firstTarget.timestamp) {
    if (currentMs >= firstMoveStart) {
      // Moving toward first target from screen center
      const fromX = viewportWidth / 2;
      const fromY = viewportHeight / 2;
      const toX = mapX(firstTarget.x);
      const toY = mapY(firstTarget.y);
      const progress = interpolate(
        currentMs,
        [firstMoveStart, firstTarget.timestamp],
        [0, 1],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      );
      const { x, y } = bezierPoint(fromX, fromY, toX, toY, easeProgress(progress));
      // Check if this first target is close to the one after it
      let firstTargetIsClose = false;
      if (targets.length > 1) {
        // Calculate distance in RECORDING coords (not content coords)
        const distRecording = Math.sqrt(
          (targets[1].x - firstTarget.x) ** 2 + 
          (targets[1].y - firstTarget.y) ** 2
        );
        firstTargetIsClose = distRecording < CLOSE_TARGET_THRESHOLD_PX;
      }
      // Calculate targetX and targetY for camera zoom
      let zoomTargetX = toX;
      let zoomTargetY = toY;
      let targetBBox = undefined;
      if (firstTarget.boundingBox) {
        // Map target bounding box to content coordinates
        targetBBox = {
          x: mapX(firstTarget.boundingBox.x),
          y: mapY(firstTarget.boundingBox.y),
          width: mapX(firstTarget.boundingBox.width),
          height: mapY(firstTarget.boundingBox.height),
        };
        if (firstTarget.type === "type") {
          zoomTargetX = targetBBox.x + 40;
          zoomTargetY = targetBBox.y + targetBBox.height / 2;
        }
      }

      return {
        x, y,
        visible: true,
        approaching: true,
        approachProgress: progress,
        targetX: zoomTargetX,
        targetY: zoomTargetY,
        isTypeTarget: firstTarget.type === "type",
        typingDuration: firstTarget.typingDuration || 0,
        nextTargetIsClose: firstTargetIsClose,
        currentTargetType: null, // no previous target yet
        movedFromCloseTarget: false, // no previous target to move from
        targetBoundingBox: targetBBox,
      };
    }
    // Not moving yet — cursor hidden
    return defaultState;
  }

  // ── Find the last target that has been reached ──
  let lastIdx = -1;
  for (let i = targets.length - 1; i >= 0; i--) {
    if (targets[i].timestamp <= currentMs) {
      lastIdx = i;
      break;
    }
  }

  // Cursor is at the last reached target
  const cursorX = mapX(targets[lastIdx].x);
  const cursorY = mapY(targets[lastIdx].y);
  const visible = true;

  // ── Check if cursor is moving toward the next target ──
  const nextIdx = lastIdx + 1;
  if (nextIdx < targets.length) {
    const nextTarget = targets[nextIdx];
    const currentTarget = targets[lastIdx];

    // Don't start moving to next target until the current action is complete.
    // For type events, that means waiting until typing finishes.
    const currentActionEnd = currentTarget.type === "type" && currentTarget.typingDuration
      ? currentTarget.timestamp + currentTarget.typingDuration + 300 // +300ms settle after typing
      : currentTarget.timestamp + 200; // +200ms settle after click

    // Calculate available gap between current action end and next event
    const availableGap = nextTarget.timestamp - currentActionEnd;

    // Use the shorter of CURSOR_MOVE_DURATION_MS or the available gap (clamped to 200ms minimum)
    // This ensures cursor approach fits within the visible video, even after trimming
    const effectiveMoveDuration = Math.max(200, Math.min(CURSOR_MOVE_DURATION_MS, availableGap));

    // The move starts effectiveMoveDuration before the next event,
    // but NEVER before the current action finishes.
    const moveStart = Math.max(
      nextTarget.timestamp - effectiveMoveDuration,
      currentActionEnd
    );

    if (currentMs >= moveStart && currentMs < nextTarget.timestamp) {
      const fromX = mapX(targets[lastIdx].x);
      const fromY = mapY(targets[lastIdx].y);
      const toX = mapX(nextTarget.x);
      const toY = mapY(nextTarget.y);
      const rawProgress = interpolate(
        currentMs,
        [moveStart, nextTarget.timestamp],
        [0, 1],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      );
      const { x, y } = bezierPoint(fromX, fromY, toX, toY, easeProgress(rawProgress));
      // Check if the target we're approaching is close to the one after it
      let approachingTargetIsClose = false;
      if (nextIdx + 1 < targets.length) {
        const distRecording = Math.sqrt(
          (targets[nextIdx + 1].x - nextTarget.x) ** 2 + 
          (targets[nextIdx + 1].y - nextTarget.y) ** 2
        );
        // If the approaching target caused a page navigation, next is on a different page
        const approachCausedNav = nextTarget.causedNavigation === true;
        approachingTargetIsClose = distRecording < CLOSE_TARGET_THRESHOLD_PX && !approachCausedNav;
      }
      // Check if the previous target (where we came from) was a type field
      const prevTargetType = targets[lastIdx].type as "click" | "type" | "highlight";
      // Check if distance from previous target to current approaching target is close
      const distFromPrevRecording = Math.sqrt(
        (nextTarget.x - targets[lastIdx].x) ** 2 + 
        (nextTarget.y - targets[lastIdx].y) ** 2
      );
      // If the previous target caused a page navigation, we came from a different page
      const prevCausedNav = targets[lastIdx].causedNavigation === true;
      const movedFromCloseTarget = distFromPrevRecording < CLOSE_TARGET_THRESHOLD_PX && !prevCausedNav;
      // Calculate targetX and targetY for camera zoom
      let zoomTargetX = toX;
      let zoomTargetY = toY;
      let targetBBox = undefined;
      if (nextTarget.boundingBox) {
        // Map target bounding box to content coordinates
        targetBBox = {
          x: mapX(nextTarget.boundingBox.x),
          y: mapY(nextTarget.boundingBox.y),
          width: mapX(nextTarget.boundingBox.width),
          height: mapY(nextTarget.boundingBox.height),
        };
        if (nextTarget.type === "type") {
          zoomTargetX = targetBBox.x + 40;
          zoomTargetY = targetBBox.y + targetBBox.height / 2;
        }
      }

      return {
        x, y,
        visible: true,
        approaching: true,
        approachProgress: rawProgress,
        targetX: zoomTargetX,
        targetY: zoomTargetY,
        isTypeTarget: nextTarget.type === "type",
        typingDuration: nextTarget.typingDuration || 0,
        nextTargetIsClose: approachingTargetIsClose,
        currentTargetType: prevTargetType,
        movedFromCloseTarget,
        targetBoundingBox: targetBBox,
      };
    }
  }

  // Check if next target is close to current position
  // If current target caused a page navigation, next target is on a different page — not close
  let nextTargetIsClose = false;
  if (nextIdx < targets.length) {
    const distRecording = Math.sqrt(
      (targets[nextIdx].x - targets[lastIdx].x) ** 2 + 
      (targets[nextIdx].y - targets[lastIdx].y) ** 2
    );
    const currentCausedNav = targets[lastIdx].causedNavigation === true;
    nextTargetIsClose = distRecording < CLOSE_TARGET_THRESHOLD_PX && !currentCausedNav;
  }

  // Calculate targetX and targetY for camera zoom
  let zoomTargetX = cursorX;
  let zoomTargetY = cursorY;
  let targetBBox = undefined;
  const lastTarget = lastIdx >= 0 ? targets[lastIdx] : null;
  if (lastTarget && lastTarget.boundingBox) {
    targetBBox = {
      x: mapX(lastTarget.boundingBox.x),
      y: mapY(lastTarget.boundingBox.y),
      width: mapX(lastTarget.boundingBox.width),
      height: mapY(lastTarget.boundingBox.height),
    };
    if (lastTarget.type === "type") {
      zoomTargetX = targetBBox.x + 40;
      zoomTargetY = targetBBox.y + targetBBox.height / 2;
    }
  }

  // Cursor is stationary at the last target
  return {
    x: cursorX,
    y: cursorY,
    visible,
    approaching: false,
    approachProgress: 1,
    targetX: zoomTargetX,
    targetY: zoomTargetY,
    isTypeTarget: lastIdx >= 0 ? targets[lastIdx].type === "type" : false,
    typingDuration: lastIdx >= 0 ? targets[lastIdx].typingDuration || 0 : 0,
    nextTargetIsClose,
    currentTargetType: lastIdx >= 0 ? (targets[lastIdx].type as "click" | "type" | "highlight" | "select" | "hover") : null,
    movedFromCloseTarget: false, // stationary — not moving from anywhere
    targetBoundingBox: targetBBox,
  };
}

/**
 * Quadratic Bézier curve between two points with a natural arc.
 */
function bezierPoint(
  fromX: number, fromY: number,
  toX: number, toY: number,
  t: number
): { x: number; y: number } {
  const midX = (fromX + toX) / 2 + (toY - fromY) * 0.15;
  const midY = (fromY + toY) / 2 - (toX - fromX) * 0.15;
  const oneMinusT = 1 - t;
  return {
    x: oneMinusT * oneMinusT * fromX + 2 * oneMinusT * t * midX + t * t * toX,
    y: oneMinusT * oneMinusT * fromY + 2 * oneMinusT * t * midY + t * t * toY,
  };
}

/**
 * Apply easing to raw linear progress for natural cursor deceleration.
 * Starts fast, slows down as it approaches the target (like a real hand).
 */
function easeProgress(t: number): number {
  // Custom easing: fast start, slow approach
  return Easing.bezier(0.22, 0.61, 0.36, 1)(t);
}
