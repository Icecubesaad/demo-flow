/**
 * Browserbase integration stub (Mode C for Phase 5).
 * Requires BROWSERBASE_API_KEY and BROWSERBASE_PROJECT_ID env vars.
 * Actual API calls are TODO(impl) — this requires a paid Browserbase account.
 */

export interface BrowserbaseConnection {
  wsEndpoint: string;
  cleanup: () => Promise<void>;
}

export async function connectBrowserbase(
  _contextId: string
): Promise<BrowserbaseConnection> {
  const apiKey = process.env.BROWSERBASE_API_KEY;
  const projectId = process.env.BROWSERBASE_PROJECT_ID;

  if (!apiKey || !projectId) {
    throw new Error(
      "Browserbase not configured. Set BROWSERBASE_API_KEY and BROWSERBASE_PROJECT_ID to use browserbase auth mode."
    );
  }

  // TODO(impl): Call Browserbase REST API to create a session bound to contextId
  // and return the wsEndpoint for Playwright to connect via chromium.connectOverCDP().
  // Reference: https://docs.browserbase.com/
  throw new Error(
    "Browserbase mode is not yet implemented. Use cookies or storageState mode instead."
  );
}
