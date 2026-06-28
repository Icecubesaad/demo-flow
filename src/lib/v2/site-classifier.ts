import { Page } from "playwright";
import { SiteContext } from "@/lib/site-analyzer";
import { FailureReason, SiteClassification } from "./types";

const BOT_TEXT_PATTERNS = [
  "captcha",
  "cloudflare",
  "verify you are human",
  "checking your browser",
  "unusual traffic",
  "access denied",
  "bot detection",
  "are you a robot",
];

const DOCS_PATTERNS = ["docs", "documentation", "guide", "api reference", "developer"];
const ECOMMERCE_PATTERNS = ["cart", "shop", "product", "checkout", "price", "shipping"];
const DASHBOARD_PATTERNS = ["dashboard", "analytics", "reports", "settings", "workspace", "team"];
const MARKETING_PATTERNS = ["pricing", "features", "customers", "contact sales", "get started"];

export async function classifyRuntimeSite(page: Page, siteContext: SiteContext): Promise<SiteClassification> {
  const fallbackText = [
    siteContext.title,
    ...siteContext.headings,
    ...siteContext.primaryCTAs,
    ...siteContext.sections,
  ].join(" ").toLowerCase();

  const metrics = await page.evaluate(() => {
    const visibleText = (document.body?.innerText || "").slice(0, 20000).toLowerCase();
    const canvases = Array.from(document.querySelectorAll("canvas"));
    const iframes = Array.from(document.querySelectorAll("iframe"));
    let crossOriginIframeCount = 0;

    for (const iframe of iframes) {
      try {
        const frameWindow = iframe.contentWindow;
        const frameDocument = frameWindow?.document;
        if (!frameDocument) crossOriginIframeCount++;
      } catch {
        crossOriginIframeCount++;
      }
    }

    const passwordInputs = document.querySelectorAll('input[type="password"]').length;
    const loginishForms = Array.from(document.querySelectorAll("form")).filter((form) => {
      const text = form.textContent?.toLowerCase() || "";
      return text.includes("sign in") || text.includes("log in") || text.includes("password");
    }).length;

    return {
      visibleText,
      canvasCount: canvases.length,
      largeCanvasCount: canvases.filter((canvas) => {
        const rect = canvas.getBoundingClientRect();
        return rect.width * rect.height > window.innerWidth * window.innerHeight * 0.25;
      }).length,
      iframeCount: iframes.length,
      crossOriginIframeCount,
      passwordInputs,
      loginishForms,
    };
  }).catch(() => ({
    visibleText: fallbackText,
    canvasCount: 0,
    largeCanvasCount: 0,
    iframeCount: 0,
    crossOriginIframeCount: 0,
    passwordInputs: siteContext.hasLoginForm ? 1 : 0,
    loginishForms: siteContext.hasLoginForm ? 1 : 0,
  }));

  const text = `${fallbackText} ${metrics.visibleText}`.toLowerCase();
  const keywordMatches = [
    ...BOT_TEXT_PATTERNS,
    ...DOCS_PATTERNS,
    ...ECOMMERCE_PATTERNS,
    ...DASHBOARD_PATTERNS,
    ...MARKETING_PATTERNS,
  ].filter((pattern) => text.includes(pattern));

  const botProtectionDetected = BOT_TEXT_PATTERNS.some((pattern) => text.includes(pattern));
  const hasAuthWall = siteContext.hasLoginForm || metrics.passwordInputs > 0 || metrics.loginishForms > 0;
  const canvasHeavy = metrics.largeCanvasCount > 0 || metrics.canvasCount >= 3;
  const iframeHeavy = metrics.crossOriginIframeCount >= 2 || metrics.iframeCount >= 5;

  const signals = {
    hasLoginForm: hasAuthWall,
    hasCookieBanner: siteContext.hasCookieBanner,
    hasCanvas: metrics.canvasCount > 0,
    canvasCount: metrics.canvasCount,
    iframeCount: metrics.iframeCount,
    crossOriginIframeCount: metrics.crossOriginIframeCount,
    botProtectionDetected,
    keywordMatches,
  };

  if (botProtectionDetected) {
    return {
      kind: "bot_protected",
      supported: false,
      reason: "The page appears to be protected by bot detection or a human verification challenge.",
      failureReason: FailureReason.BOT_PROTECTION_DETECTED,
      signals,
    };
  }

  if (canvasHeavy) {
    return {
      kind: "canvas_heavy",
      supported: false,
      reason: "The primary interaction surface appears to be canvas-based, which is outside the v1 beta support envelope.",
      failureReason: FailureReason.CANVAS_UNSUPPORTED,
      signals,
    };
  }

  if (iframeHeavy) {
    return {
      kind: "iframe_heavy",
      supported: false,
      reason: "The page relies on multiple or cross-origin iframe surfaces that cannot be reliably automated in v1 beta.",
      failureReason: FailureReason.IFRAME_UNSUPPORTED,
      signals,
    };
  }

  if (hasAuthWall) {
    return {
      kind: "auth_required",
      supported: true,
      reason: "The page appears to require authentication; it is supported only with a valid saved session.",
      failureReason: FailureReason.AUTH_REQUIRED,
      signals,
    };
  }

  if (DASHBOARD_PATTERNS.some((pattern) => text.includes(pattern))) {
    return { kind: "dashboard_saas", supported: true, reason: "Standard SaaS/dashboard signals detected.", signals };
  }

  if (ECOMMERCE_PATTERNS.some((pattern) => text.includes(pattern))) {
    return { kind: "ecommerce", supported: true, reason: "Ecommerce/product browsing signals detected.", signals };
  }

  if (DOCS_PATTERNS.some((pattern) => text.includes(pattern))) {
    return { kind: "docs", supported: true, reason: "Documentation/help-center signals detected.", signals };
  }

  if (MARKETING_PATTERNS.some((pattern) => text.includes(pattern))) {
    return { kind: "marketing", supported: true, reason: "Marketing/landing-page signals detected.", signals };
  }

  return {
    kind: "public_page",
    supported: true,
    reason: "No unsupported preflight signals detected.",
    signals,
  };
}

export function classifyFailureCategory(reason?: FailureReason): "user_action_required" | "unsupported_site" | "temporary_infra" | "agent_uncertain" | "unknown" {
  switch (reason) {
    case FailureReason.AUTH_REQUIRED:
    case FailureReason.AUTH_EXPIRED:
    case FailureReason.USER_GOAL_UNCLEAR:
      return "user_action_required";
    case FailureReason.CANVAS_UNSUPPORTED:
    case FailureReason.IFRAME_UNSUPPORTED:
    case FailureReason.BOT_PROTECTION_DETECTED:
    case FailureReason.UNSUPPORTED_WORKFLOW:
      return "unsupported_site";
    case FailureReason.PAGE_STILL_LOADING:
      return "temporary_infra";
    case FailureReason.MODEL_UNCERTAIN:
    case FailureReason.TARGET_NOT_FOUND:
    case FailureReason.TARGET_NOT_ACTIONABLE:
    case FailureReason.OBSTRUCTION_UNRESOLVED:
    case FailureReason.STEP_BUDGET_EXCEEDED:
      return "agent_uncertain";
    default:
      return "unknown";
  }
}
