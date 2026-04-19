export interface ClickEvent {
  x: number;
  y: number;
  timestamp: number;
  label?: string;
  type?: "click" | "type"; // distinguishes click from type events
  typingDuration?: number; // ms the typing takes (for zoom to stay during typing)
}

export interface EventLog {
  events: ClickEvent[];
  duration: number;
  viewport: {
    width: number;
    height: number;
  };
  url: string;
}

export interface ZoomKeyframe {
  frame: number;
  scale: number;
  translateX: number;
  translateY: number;
  easing: "in" | "out" | "in-out";
}

export type StepAction = "navigate" | "click" | "scroll" | "type" | "wait" | "screenshot";

export interface StepInstruction {
  action: StepAction;
  selector?: string; // kept for backward compat, but AI resolution preferred
  description?: string; // semantic description like "Get Started button" — resolved by AI at runtime
  url?: string;
  value?: string;
  pixels?: number;
  duration?: number;
  label?: string;
}

export type JobStatus =
  | "generating_script"
  | "executing_flow"
  | "rendering_video"
  | "applying_motion_blur"
  | "complete"
  | "error";

export interface Job {
  id: string;
  status: JobStatus;
  progress: number;
  url: string;
  description: string;
  videoUrl?: string;
  error?: string;
  createdAt: number;
}
