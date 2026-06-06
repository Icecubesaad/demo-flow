import { StepInstruction } from "@/remotion/types";

const DESCRIPTION_BLOCKLIST = [
  { pattern: /\b(login|sign[\s-]?in)\b.*\b(bank|paypal|venmo|crypto|wallet)\b/i, reason: "Financial login" },
  { pattern: /\b(transfer|send|withdraw)\b.*\$|\b\d+\s*(usd|btc|eth)\b/i, reason: "Money transfer" },
  { pattern: /\b(scrape|harvest|extract.*data|crawl|bulk.?download)\b/i, reason: "Scraping" },
  { pattern: /\b(captcha|bypass|circumvent)\b/i, reason: "Security bypass" },
  { pattern: /\b(admin\s+panel|root\s+access|account\s+takeover)\b/i, reason: "Admin abuse" },
  { pattern: /\b(spam|mass\s+message)\b/i, reason: "Spam" },
];

export function screenDescription(description: string): { ok: true } | { ok: false; reason: string } {
  for (const rule of DESCRIPTION_BLOCKLIST) {
    if (rule.pattern.test(description)) {
      return { ok: false, reason: `Policy violation: ${rule.reason}` };
    }
  }
  return { ok: true };
}

export function screenLLMOutput(
  steps: StepInstruction[],
  description?: string
): { ok: true } | { ok: false; reason: string } {
  const emailPattern = /^[\w.-]+@[\w.-]+\.\w+$/;
  const ccPattern = /\b\d{13,19}\b/;

  // Pre-extract user-provided sensitive values from the description so we can
  // allow them even if the LLM formats them slightly differently.
  const descLower = description?.toLowerCase() ?? "";
  const userProvidedEmails: string[] = [];
  if (description) {
    const emailGlobal = /[\w.-]+@[\w.-]+\.\w+/g;
    let m: RegExpExecArray | null;
    while ((m = emailGlobal.exec(description)) !== null) {
      userProvidedEmails.push(m[0].toLowerCase());
    }
  }

  for (const step of steps) {
    if (step.action === "type" && step.value) {
      const valLower = step.value.toLowerCase();

      // Allow values that the user explicitly provided in their description
      // (case-insensitive check, and also match substrings)
      const userExplicit = description?.includes(step.value) || descLower.includes(valLower);
      if (userExplicit) continue;

      // Allow if the value is a user-provided email (case-insensitive)
      if (emailPattern.test(step.value) && userProvidedEmails.some(e => e === valLower)) {
        continue;
      }

      if (emailPattern.test(step.value)) {
        return { ok: false, reason: "Policy violation: email in generated script" };
      }
      if (ccPattern.test(step.value)) {
        return { ok: false, reason: "Policy violation: credit card in generated script" };
      }
    }
  }
  return { ok: true };
}
