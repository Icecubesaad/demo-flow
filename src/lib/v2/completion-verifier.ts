import { Page } from "playwright";
import { DemoPlan, RuntimeObservation } from "./types";

// ─── Completion Verification ────────────────────────────────────────

export interface CompletionVerification {
  success: boolean;
  confidence: number;
  reason: string;
  evidence: string[];
  nextRecommendation: "continue" | "replan" | "fail";
}

interface CompletionMatchSources {
  visibleCorpus: string;
  headings: string[];
  interactiveTexts: string[];
}

/**
 * Verify that the demo has genuinely completed by checking visible page
 * evidence against the plan's success criteria and visual priorities.
 *
 * The model alone is NOT trusted to decide success. At least one success
 * criterion must have visible evidence on the page.
 */
export async function verifyDemoCompletion(args: {
  page: Page;
  plan: DemoPlan;
  observation: RuntimeObservation;
  currentStepIndex: number;
  completedStepIds: string[];
}): Promise<CompletionVerification> {
  const { plan, observation, currentStepIndex, completedStepIds } = args;

  const evidence: string[] = [];
  let matchedCriteria = 0;
  const totalCriteria = plan.successCriteria.length;
  const sources = buildMatchSources(observation);

  for (const criterion of plan.successCriteria) {
    const match = findKeywordMatch(criterion, sources);
    if (match) {
      matchedCriteria++;
      evidence.push(`Criterion matched in ${match.source}: "${criterion}"`);
    }
  }

  let visualMatches = 0;
  for (const visualPriority of plan.visualPriorities) {
    const match = findKeywordMatch(visualPriority, sources);
    if (match) {
      visualMatches++;
      evidence.push(
        `Visual priority visible in ${match.source}: "${visualPriority}"`,
      );
    }
  }

  const totalSteps = plan.narrative.length;
  const onFinalStep = currentStepIndex >= totalSteps - 1;

  if (!onFinalStep) {
    return {
      success: false,
      confidence: 0,
      reason: `Only on step ${currentStepIndex + 1}/${totalSteps}. Completed ${completedStepIds.length}/${totalSteps} narrative steps so far.`,
      evidence,
      nextRecommendation: "continue",
    };
  }

  if (matchedCriteria === 0 && evidence.length === 0) {
    return {
      success: false,
      confidence: 0,
      reason: `No success criteria matched. Expected: ${plan.successCriteria.join("; ")}`,
      evidence,
      nextRecommendation: "replan",
    };
  }

  const confidence = totalCriteria > 0 ? matchedCriteria / totalCriteria : 0;

  if (matchedCriteria > 0) {
    return {
      success: true,
      confidence,
      reason: `${matchedCriteria}/${totalCriteria} success criteria matched with visible evidence.${visualMatches > 0 ? ` ${visualMatches} visual priorities also matched.` : ""}`,
      evidence,
      nextRecommendation: "continue",
    };
  }

  return {
    success: false,
    confidence: 0.2,
    reason: `Visual priorities visible but no success criteria matched.`,
    evidence,
    nextRecommendation: "replan",
  };
}

// ─── Helpers ────────────────────────────────────────────────────────

function buildMatchSources(
  observation: RuntimeObservation,
): CompletionMatchSources {
  const visibleTexts = observation.visibleText
    .map(normalizeText)
    .filter(Boolean);
  const headings = observation.a11ySummary
    .filter((node) => /^h[1-6]$/i.test(node.role))
    .map((node) => normalizeText(node.name))
    .filter(Boolean);
  const interactiveTexts = observation.interactiveElements
    .map((element) => normalizeText(element.text))
    .filter(Boolean);

  return {
    visibleCorpus: visibleTexts.join(" "),
    headings,
    interactiveTexts,
  };
}

function findKeywordMatch(
  text: string,
  sources: CompletionMatchSources,
): { source: "heading" | "interactive text" | "visible text" } | null {
  const candidates = extractKeywords(text);

  if (
    candidates.phrases.some((phrase) =>
      containsInAnySource(phrase, sources.headings),
    )
  ) {
    return { source: "heading" };
  }

  if (
    candidates.phrases.some((phrase) =>
      containsInAnySource(phrase, sources.interactiveTexts),
    )
  ) {
    return { source: "interactive text" };
  }

  if (
    candidates.phrases.some((phrase) => sources.visibleCorpus.includes(phrase))
  ) {
    return { source: "visible text" };
  }

  const tokenMatches = countMatchedTokens(candidates.tokens, sources);
  if (
    tokenMatches >= 2 ||
    (candidates.tokens.length === 1 && tokenMatches === 1)
  ) {
    return { source: "visible text" };
  }

  return null;
}

function containsInAnySource(candidate: string, values: string[]): boolean {
  return values.some((value) => value.includes(candidate));
}

function countMatchedTokens(
  tokens: string[],
  sources: CompletionMatchSources,
): number {
  const uniqueMatches = new Set<string>();

  for (const token of tokens) {
    if (token.length < 4) continue;
    if (
      sources.visibleCorpus.includes(token) ||
      containsInAnySource(token, sources.headings) ||
      containsInAnySource(token, sources.interactiveTexts)
    ) {
      uniqueMatches.add(token);
    }
  }

  return uniqueMatches.size;
}

/**
 * Extract meaningful lowercase keywords from a criterion string.
 * Keeps the current keyword-based approach, while normalizing simple
 * singular/plural variants and generating a few conservative phrase chunks.
 */
function extractKeywords(text: string): {
  phrases: string[];
  tokens: string[];
} {
  const stopWords = new Set([
    "the",
    "a",
    "an",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "or",
    "and",
    "of",
    "in",
    "on",
    "at",
    "to",
    "for",
    "with",
    "has",
    "have",
    "had",
    "it",
    "its",
    "that",
    "this",
    "should",
    "must",
    "will",
    "can",
    "could",
    "would",
    "page",
    "visible",
    "loaded",
    "successfully",
    "shown",
    "displayed",
  ]);

  const normalized = normalizeText(text);
  const rawWords = normalized.split(/\s+/).filter(Boolean);
  const filteredWords = rawWords.filter(
    (word) => word.length > 2 && !stopWords.has(word),
  );
  const singularWords = filteredWords.map(singularizeWord);

  const phrases = new Set<string>();
  if (normalized.length > 3) {
    phrases.add(normalized);
  }

  const singularPhrase = singularWords.join(" ").trim();
  if (singularPhrase.length > 3) {
    phrases.add(singularPhrase);
  }

  for (let i = 0; i < filteredWords.length - 1; i++) {
    phrases.add(`${filteredWords[i]} ${filteredWords[i + 1]}`);
    phrases.add(`${singularWords[i]} ${singularWords[i + 1]}`);
  }

  const tokens = new Set<string>();
  for (const word of filteredWords) {
    tokens.add(word);
  }
  for (const singularWord of singularWords) {
    tokens.add(singularWord);
  }

  return {
    phrases: Array.from(phrases).filter((phrase) => phrase.length > 3),
    tokens: Array.from(tokens).filter((token) => token.length > 2),
  };
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function singularizeWord(word: string): string {
  if (word.length <= 3) {
    return word;
  }

  if (word.endsWith("ies") && word.length > 4) {
    return `${word.slice(0, -3)}y`;
  }

  if (word.endsWith("sses") || word.endsWith("ss") || word.endsWith("us")) {
    return word;
  }

  if (word.endsWith("es") && word.length > 4) {
    return word.slice(0, -2);
  }

  if (word.endsWith("s") && !word.endsWith("sis") && word.length > 3) {
    return word.slice(0, -1);
  }

  return word;
}
