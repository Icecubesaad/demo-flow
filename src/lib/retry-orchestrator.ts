/**
 * Run an async function with retries. Each attempt gets the previous
 * attempt's error message so the function can adjust (e.g., regenerate
 * an LLM script with the failure as context).
 */
export async function runWithRetry<T>(
  fn: (attempt: number, lastError?: string) => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: string | undefined;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn(i + 1, lastError);
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.warn(`[Retry] Attempt ${i + 1}/${maxAttempts} failed: ${lastError}`);
      if (i === maxAttempts - 1) throw err;
    }
  }
  throw new Error("runWithRetry: unreachable");
}
