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
  currentTargetType: "click" | "type" | null; // type of the current stationary target
  movedFromCloseTarget: boolean; // cursor moved from a nearby previous target — stay zoomed
}

// How long the cursor takes to move from one point to the next
const CURSOR_MOVE_DURATION_MS = 700;

// Pixel threshold (in content coords) — if next target is within this distance,
// don't zoom out between them (e.g. email → password fields)
const CLOSE_TARGET_THRESHOLD_PX = 250;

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

  // Only click/type events have meaningful cursor positions
  const targets = events.filter(
    (e) => e.type === "click" || e.type === "type"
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
        const nextX = mapX(targets[1].x);
        const nextY = mapY(targets[1].y);
        const dist = Math.sqrt((nextX - toX) ** 2 + (nextY - toY) ** 2);
        firstTargetIsClose = dist < CLOSE_TARGET_THRESHOLD_PX;
      }
      return {
        x, y,
        visible: true,
        approaching: true,
        approachProgress: progress,
        targetX: toX,
        targetY: toY,
        isTypeTarget: firstTarget.type === "type",
        typingDuration: firstTarget.typingDuration || 0,
        nextTargetIsClose: firstTargetIsClose,
        currentTargetType: null, // no previous target yet
        movedFromCloseTarget: false, // no previous target to move from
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
  let cursorX = mapX(targets[lastIdx].x);
  let cursorY = mapY(targets[lastIdx].y);
  let visible = true;

  // ── Check if cursor is moving toward the next target ──
  const nextIdx = lastIdx + 1;
  if (nextIdx < targets.length) {
    const nextTarget = targets[nextIdx];
    const moveStart = nextTarget.timestamp - CURSOR_MOVE_DURATION_MS;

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
        const afterNextX = mapX(targets[nextIdx + 1].x);
        const afterNextY = mapY(targets[nextIdx + 1].y);
        const dist = Math.sqrt((afterNextX - toX) ** 2 + (afterNextY - toY) ** 2);
        approachingTargetIsClose = dist < CLOSE_TARGET_THRESHOLD_PX;
      }
      // Check if the previous target (where we came from) was a type field
      const prevTargetType = targets[lastIdx].type as "click" | "type";
      // Check if distance from previous target to current approaching target is close
      const distFromPrev = Math.sqrt((toX - fromX) ** 2 + (toY - fromY) ** 2);
      const movedFromCloseTarget = distFromPrev < CLOSE_TARGET_THRESHOLD_PX;
      return {
        x, y,
        visible: true,
        approaching: true,
        approachProgress: rawProgress,
        targetX: toX,
        targetY: toY,
        isTypeTarget: nextTarget.type === "type",
        typingDuration: nextTarget.typingDuration || 0,
        nextTargetIsClose: approachingTargetIsClose,
        currentTargetType: prevTargetType,
        movedFromCloseTarget, // new field
      };
    }
  }

  // Check if next target is close to current position
  let nextTargetIsClose = false;
  if (nextIdx < targets.length) {
    const nextX = mapX(targets[nextIdx].x);
    const nextY = mapY(targets[nextIdx].y);
    const dist = Math.sqrt((nextX - cursorX) ** 2 + (nextY - cursorY) ** 2);
    nextTargetIsClose = dist < CLOSE_TARGET_THRESHOLD_PX;
  }

  // Cursor is stationary at the last target
  return {
    x: cursorX,
    y: cursorY,
    visible,
    approaching: false,
    approachProgress: 1,
    targetX: cursorX,
    targetY: cursorY,
    isTypeTarget: lastIdx >= 0 ? targets[lastIdx].type === "type" : false,
    typingDuration: lastIdx >= 0 ? targets[lastIdx].typingDuration || 0 : 0,
    nextTargetIsClose,
    currentTargetType: lastIdx >= 0 ? (targets[lastIdx].type as "click" | "type") : null,
    movedFromCloseTarget: false, // stationary — not moving from anywhere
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
