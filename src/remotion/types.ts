export interface ClickEvent {
  x: number;
  y: number;
  timestamp: number;
  label?: string;
  type?: "click" | "type" | "navigate" | "scroll" | "screenshot" | "highlight" | "follow" | "hover" | "select";
  typingDuration?: number; // ms the typing takes (for zoom to stay during typing)
  causedNavigation?: boolean; // true if this click triggered a page redirect
  duration?: number; // ms to dwell/zoom for highlight events
  value?: string; // typed value (to determine text length in ZoomTransform)
  // ── Select overlay fields ──
  options?: string[]; // dropdown option labels (for DropdownOverlay)
  selectedValue?: string; // which option was selected
  selectDuration?: number; // ms the dropdown animation takes
  // ── Bounding box for zoom panning ──
  boundingBox?: { x: number; y: number; width: number; height: number }; // element bbox in recording coords
  // ── V2 Semantic Metadata ──
  semanticTargetInfo?: {
    role?: string;
    text?: string;
    id?: string;
  };
  confidence?: number;
  demoStepId?: string;
  visualIntent?: string;
  dwellReason?: string;
  zoomHint?: "in" | "out" | "macro" | "none";
  scrollMetadata?: {
    isDeadEnd: boolean;
    scrolled: boolean;
  };
}
/**
 * Represents a visible activity window during recording.
 * The trimmer will keep these segments and only cut the dead gaps between them.
 */
export interface ActivitySegment {
  startMs: number; // ms from start of recording
  endMs: number;   // ms from start of recording
  label: string;   // human-readable label for debugging
}

export interface TrimSegment {
  originalStart: number;
  originalEnd: number;
  trimmedStart: number;
  trimmedEnd: number;
  type: "keep" | "gap";
}

export interface EventLog {
  events: ClickEvent[];
  duration: number;
  viewport: {
    width: number;
    height: number;
  };
  url: string;
  activitySegments?: ActivitySegment[]; // recorded activity windows for dead-time trimming
  trimSegments?: TrimSegment[];
}


export interface ZoomKeyframe {
  frame: number;
  scale: number;
  translateX: number;
  translateY: number;
  easing: "in" | "out" | "in-out";
}

export type StepAction =
  | "navigate" | "click" | "scroll" | "scrollTo" | "type" | "wait" | "screenshot"
  | "hover" | "select" | "keyCombo" | "submit" | "waitFor" | "highlight";

export interface StepInstruction {
  action: StepAction;
  selector?: string; // kept for backward compat, but AI resolution preferred
  description?: string; // semantic description like "Get Started button" — resolved by AI at runtime
  url?: string;
  value?: string;
  text?: string; // alias for value, used by LLM for select/keyCombo actions
  pixels?: number;
  duration?: number;
  label?: string;
  waitForType?: "text" | "element" | "elementGone";
  waitForValue?: string;
  maxWaitMs?: number;
}

export type JobStatus =
  | "pending"
  | "generating_script"
  | "executing_flow"
  | "rendering_video"
  | "applying_motion_blur"
  | "complete"
  | "error"
  | "canceled";

export interface Job {
  id: string;
  status: JobStatus;
  progress: number;
  url: string;
  description: string;
  videoUrl?: string;
  error?: string;
  errorCode?: string;
  failureCategory?: string;
  failureDetails?: string;
  diagnosticTraceUrl?: string;
  siteClassification?: string;
  createdAt: number;
  userId?: string;
}
