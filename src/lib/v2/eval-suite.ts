export interface EvalScenario {
  id: string;
  category: "marketing" | "dashboard" | "ai_streaming" | "ecommerce" | "auth";
  url: string;
  prompt: string;
  expectedSuccessCriteria: string[];
}

/**
 * Deterministic smoke tests using stable, simple public sites.
 * These should be reliable enough to run in CI without flaking.
 */
export const SMOKE_SCENARIOS: EvalScenario[] = [
  {
    id: "smoke-hn",
    category: "dashboard",
    url: "https://news.ycombinator.com",
    prompt: "Browse the top stories, navigate to the Show HN list, and highlight the top post",
    expectedSuccessCriteria: ["Show HN list loaded successfully"],
  },
  {
    id: "smoke-react-docs",
    category: "marketing",
    url: "https://react.dev",
    prompt: "Navigate to the installation docs and find how to start a new React project",
    expectedSuccessCriteria: ["Installation guides or frameworks list are visible"],
  },
];

/**
 * Real-world scenarios — best-effort, may fail due to site changes,
 * A/B testing, geo-restrictions, or bot protection.
 *
 * Do NOT hardcode private credentials.
 * These are useful for manual regression testing but should not gate releases.
 */
export const REALWORLD_SCENARIOS: EvalScenario[] = [
  {
    id: "marketing-landing",
    category: "marketing",
    url: "https://stripe.com",
    prompt: "Show the global payments infrastructure and locate the developers section",
    expectedSuccessCriteria: ["Developers link or section is visible"],
  },
  {
    id: "ecommerce-browse",
    category: "ecommerce",
    url: "https://www.airbnb.com",
    prompt: "Browse available cabins or beach houses in a popular destination",
    expectedSuccessCriteria: ["Property listings are shown on page"],
  },
  {
    id: "ai-chat-flow",
    category: "ai_streaming",
    url: "https://huggingface.co/chat",
    prompt: "Show the active models or the trending spaces list",
    expectedSuccessCriteria: ["List of spaces or models is visible"],
  },
];

/**
 * Default eval suite uses smoke scenarios only.
 * Use REALWORLD_SCENARIOS for manual best-effort testing.
 */
export const EVAL_SCENARIOS = SMOKE_SCENARIOS;
