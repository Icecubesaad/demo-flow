import fs from "fs";
import path from "path";
import { FailureReason, RunDiagnostic, RunDiagnosticStep } from "./types";

/**
 * Recursively sweeps through an object or array to redact any keys that
 * match sensitive patterns (passwords, tokens, cookies, auth headers, secret keys, etc.).
 */
export function redactSensitiveFields(obj: unknown): unknown {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => redactSensitiveFields(item));
  }

  if (typeof obj === "object") {
    const record = obj as Record<string, unknown>;
    let isPasswordAction = false;
    if (record.target && typeof record.target === "object") {
      const targetStr = JSON.stringify(record.target).toLowerCase();
      if (targetStr.includes("password") || targetStr.includes("pass")) {
        isPasswordAction = true;
      }
    }

    const redacted: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
      const lowerKey = key.toLowerCase();
      
      const isSensitive = 
        lowerKey === "authorization" ||
        lowerKey === "cookie" ||
        lowerKey === "cookies" ||
        lowerKey === "password" ||
        lowerKey === "pass" ||
        lowerKey === "token" ||
        lowerKey === "secret" ||
        lowerKey === "jwt" ||
        lowerKey === "bearer" ||
        lowerKey === "auth" ||
        lowerKey === "credential" ||
        lowerKey === "credentials" ||
        lowerKey.endsWith("password") ||
        lowerKey.endsWith("token") ||
        lowerKey.endsWith("secret") ||
        lowerKey.endsWith("jwt") ||
        lowerKey.endsWith("key") ||
        ((key === "text" || key === "value") && isPasswordAction);

      if (isSensitive) {
        redacted[key] = "[REDACTED]";
      } else {
        redacted[key] = redactSensitiveFields(record[key]);
      }
    }
    return redacted;
  }

  if (typeof obj === "string") {
    const lowerObj = obj.toLowerCase();
    if (lowerObj.startsWith("bearer ") || lowerObj.includes("bearer ")) {
      return "[REDACTED_BEARER_TOKEN]";
    }
    // JWTs commonly start with eyJ (base64 for {" )
    if (obj.startsWith("eyJ") && obj.split(".").length >= 3) {
      return "[REDACTED_JWT_TOKEN]";
    }
    if (obj.includes("sessionId=") || obj.includes("csrf=") || obj.includes("token=")) {
      return "[REDACTED_CREDENTIAL_STRING]";
    }
  }

  return obj;
}

/**
 * Creates a structured, classified failure object suitable for insertion
 * into the RunDiagnostic log.
 */
export function createClassifiedFailure(
  reason: FailureReason,
  message: string,
  technicalDetails?: string
): NonNullable<RunDiagnostic["failure"]> {
  return {
    reason,
    message,
    technicalDetails,
    timestamp: Date.now()
  };
}

/**
 * Appends a step diagnostic record to the trace log, auto-incrementing
 * total estimated cost if present.
 */
export function appendStepDiagnostic(
  diagnostic: RunDiagnostic,
  step: RunDiagnosticStep
): RunDiagnostic {
  diagnostic.steps.push(step);
  if (step.estimatedCostUsd) {
    diagnostic.totalCostUsd += step.estimatedCostUsd;
  }
  return diagnostic;
}

/**
 * Redacts and serializes the complete RunDiagnostic trace to a JSON file.
 * Automatically handles directory creation if needed.
 */
export function saveDiagnosticTrace(
  diagnostic: RunDiagnostic,
  outputPath: string
): void {
  const redactedTrace = redactSensitiveFields(diagnostic);
  
  // Ensure the target directory exists
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(
    outputPath,
    JSON.stringify(redactedTrace, null, 2),
    "utf-8"
  );
}
