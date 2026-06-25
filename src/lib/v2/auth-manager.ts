import { BrowserContext } from "playwright";

export interface SavedSession {
  sessionId: string;
  userId: string;
  cookies: Array<{
    name: string;
    value: string;
    domain: string;
    path: string;
    expires: number;
    httpOnly: boolean;
    secure: boolean;
    sameSite: "Strict" | "Lax" | "None";
  }>;
  localStorage: Array<{ key: string; value: string }>;
  sessionStorage: Array<{ key: string; value: string }>;
  updatedAt: number;
}

/**
 * Restore a SavedSession (cookies, localStorage, sessionStorage) into a fresh BrowserContext.
 */
export async function applySessionState(
  context: BrowserContext,
  session: SavedSession
): Promise<void> {
  console.log(`[AuthManager] Restoring session state for userId=${session.userId}, sessionId=${session.sessionId}`);

  try {
    // 1. Add cookies to the browser context
    if (session.cookies && session.cookies.length) {
      await context.addCookies(session.cookies);
    }

    // 2. LocalStorage and SessionStorage require a page load to be applied.
    // We add an init script that will run on every page navigation to seed these values.
    await context.addInitScript((data) => {
      try {
        for (const item of data.localStorage) {
          window.localStorage.setItem(item.key, item.value);
        }
        for (const item of data.sessionStorage) {
          window.sessionStorage.setItem(item.key, item.value);
        }
      } catch (err) {
        console.error("Failed to seed storage state:", err);
      }
    }, {
      localStorage: session.localStorage || [],
      sessionStorage: session.sessionStorage || [],
    });
  } catch (err) {
    console.warn(`[AuthManager] Failed to apply session state:`, err instanceof Error ? err.message : err);
  }
}

/**
 * Capture cookies, localStorage, and sessionStorage from an active BrowserContext.
 */
export async function captureSessionState(
  context: BrowserContext,
  userId: string,
  sessionId: string
): Promise<SavedSession> {
  console.log(`[AuthManager] Capturing session state for userId=${userId}, sessionId=${sessionId}`);

  const cookies = await context.cookies();
  const pages = context.pages();
  const page = pages[0];

  let localStorage: Array<{ key: string; value: string }> = [];
  let sessionStorage: Array<{ key: string; value: string }> = [];

  if (page) {
    try {
      const storage = await page.evaluate(() => {
        const localItems: Array<{ key: string; value: string }> = [];
        const sessionItems: Array<{ key: string; value: string }> = [];

        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (key) {
            localItems.push({ key, value: window.localStorage.getItem(key) || "" });
          }
        }

        for (let i = 0; i < window.sessionStorage.length; i++) {
          const key = window.sessionStorage.key(i);
          if (key) {
            sessionItems.push({ key, value: window.sessionStorage.getItem(key) || "" });
          }
        }

        return { localStorage: localItems, sessionStorage: sessionItems };
      });

      localStorage = storage.localStorage;
      sessionStorage = storage.sessionStorage;
    } catch (err) {
      console.warn(`[AuthManager] Failed to capture web storage:`, err instanceof Error ? err.message : err);
    }
  }

  return {
    sessionId,
    userId,
    cookies,
    localStorage,
    sessionStorage,
    updatedAt: Date.now(),
  };
}

/**
 * Sweep session records and replace sensitive credentials, Bearer tokens, or passwords
 * with generic redacted labels to prevent leaks in logs.
 */
export function redactSensitiveSession(session: SavedSession): SavedSession {
  const sensitiveKeys = /(password|token|jwt|auth|session|secret|key|cookie|api_key|private)/i;

  const redactedCookies = session.cookies.map((c) => {
    if (sensitiveKeys.test(c.name)) {
      return { ...c, value: "[REDACTED_SENSITIVE_COOKIE]" };
    }
    return c;
  });

  const redactedLocal = session.localStorage.map((item) => {
    if (sensitiveKeys.test(item.key) || item.value.length > 500) {
      return { ...item, value: "[REDACTED_SENSITIVE_LOCAL]" };
    }
    return item;
  });

  const redactedSession = session.sessionStorage.map((item) => {
    if (sensitiveKeys.test(item.key) || item.value.length > 500) {
      return { ...item, value: "[REDACTED_SENSITIVE_SESSION]" };
    }
    return item;
  });

  return {
    ...session,
    cookies: redactedCookies,
    localStorage: redactedLocal,
    sessionStorage: redactedSession,
  };
}
