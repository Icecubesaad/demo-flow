export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export enum FailureReason {
  AUTH_REQUIRED = "AUTH_REQUIRED",
  AUTH_EXPIRED = "AUTH_EXPIRED",
  TARGET_NOT_FOUND = "TARGET_NOT_FOUND",
  TARGET_NOT_ACTIONABLE = "TARGET_NOT_ACTIONABLE",
  PAGE_STILL_LOADING = "PAGE_STILL_LOADING",
  OBSTRUCTION_UNRESOLVED = "OBSTRUCTION_UNRESOLVED",
  IFRAME_UNSUPPORTED = "IFRAME_UNSUPPORTED",
  CANVAS_UNSUPPORTED = "CANVAS_UNSUPPORTED",
  BOT_PROTECTION_DETECTED = "BOT_PROTECTION_DETECTED",
  STEP_BUDGET_EXCEEDED = "STEP_BUDGET_EXCEEDED",
  MODEL_UNCERTAIN = "MODEL_UNCERTAIN",
  USER_GOAL_UNCLEAR = "USER_GOAL_UNCLEAR",
  UNSUPPORTED_WORKFLOW = "UNSUPPORTED_WORKFLOW",
  UNKNOWN = "UNKNOWN"
}

export type JobFailureCategory =
  | "user_action_required"
  | "unsupported_site"
  | "temporary_infra"
  | "agent_uncertain"
  | "unknown";

export type SiteClassificationKind =
  | "public_page"
  | "auth_required"
  | "marketing"
  | "docs"
  | "ecommerce"
  | "dashboard_saas"
  | "canvas_heavy"
  | "iframe_heavy"
  | "bot_protected"
  | "unknown";

export interface SiteClassification {
  kind: SiteClassificationKind;
  supported: boolean;
  reason: string;
  failureReason?: FailureReason;
  signals: {
    hasLoginForm?: boolean;
    hasCookieBanner?: boolean;
    hasCanvas?: boolean;
    canvasCount?: number;
    iframeCount?: number;
    crossOriginIframeCount?: number;
    botProtectionDetected?: boolean;
    keywordMatches?: string[];
  };
}

export interface DemoStep {
  id: string;
  intent: string;
  visualGoal: string;
  expectedState?: string;
}

export interface DemoPlan {
  goal: string;
  targetAudience?: string;
  narrative: DemoStep[];
  successCriteria: string[];
  visualPriorities: string[];
  constraints: string[];
}

export interface InteractiveNode {
  id: string;
  role: string;
  text: string;
  selector: string;
  boundingBox: BoundingBox;
  isVisible: boolean;
  isEnabled: boolean;
}

export interface A11yNode {
  role: string;
  name: string;
  description?: string;
}

export interface PageState {
  isLoading: boolean;
  isStreaming: boolean;
  hasModal: boolean;
  routeChanging: boolean;
  hasCrossOriginsIframes?: boolean;
}

export interface ScrollState {
  x: number;
  y: number;
  scrollHeight: number;
  scrollWidth: number;
  clientHeight: number;
  clientWidth: number;
}

export interface ActionRecord {
  timestamp: number;
  action: string;
  target?: string;
  success: boolean;
  error?: string;
}

export interface RuntimeObservation {
  url: string;
  screenshot?: Buffer;
  interactiveElements: InteractiveNode[];
  visibleText: string[];
  a11ySummary: A11yNode[];
  domGeometry?: {
    windowWidth: number;
    windowHeight: number;
    documentWidth: number;
    documentHeight: number;
  };
  scrollState: ScrollState;
  pageState: PageState;
  recentActions: ActionRecord[];
  activeDemoStep: DemoStep;
}

export interface TargetDescriptor {
  id?: string;
  /** @deprecated Prefer id. Retained for backward compat only. */
  selector?: string;
  textHint?: string;
  roleHint?: string;
  boundingBox?: BoundingBox;
}

export interface RuntimeDecision {
  action:
    | "click"
    | "type"
    | "paste"
    | "clear"
    | "pressKey"
    | "hover"
    | "selectOption"
    | "scroll"
    | "wait"
    | "goBack"
    | "replan"
    | "recover"
    | "finish"
    | "fail";
  target?: TargetDescriptor;
  text?: string;
  key?: string;
  reason: string;
  expectedOutcome: string;
  confidence: number;
}

export interface VerificationResult {
  success: boolean;
  reason: string;
  nextRecommendation?: "continue" | "retry" | "replan" | "fail";
  /** Evidence-based step progress signal from the outcome verifier. */
  stepProgress?: "stay" | "advance";
}

export interface DemoEvent {
  type: "click" | "type" | "scroll" | "wait" | "navigation" | "highlight" | "recovery" | "finish" | "failure";
  timestampMs: number;
  durationMs?: number;
  label: string;
  target?: {
    role?: string;
    text?: string;
    bbox?: BoundingBox;
    confidence: number;
  };
  demoStepId?: string;
  visualIntent?: string;
  dwellReason?: string;
  zoomHint?: "in" | "out" | "macro" | "none";
  scrollMetadata?: {
    isDeadEnd: boolean;
    scrolled: boolean;
  };
}

export interface RunDiagnosticStep {
  stepIndex: number;
  timestamp: number;
  activeDemoStepId?: string;
  decision: RuntimeDecision;
  verification?: VerificationResult;
  durationMs: number;
  tokensUsed?: number;
  estimatedCostUsd?: number;
}

export interface RunDiagnostic {
  jobId: string;
  url: string;
  goal: string;
  plan?: DemoPlan;
  siteClassification?: SiteClassification;
  startedAt: number;
  finishedAt?: number;
  totalCostUsd: number;
  steps: RunDiagnosticStep[];
  failure?: {
    reason: FailureReason;
    message: string;
    technicalDetails?: string;
    timestamp: number;
  };
}
