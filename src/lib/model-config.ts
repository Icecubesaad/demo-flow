/**
 * Centralized model configuration.
 *
 * Two env vars control every LLM call in the app:
 *   - DEMOFLOW_PRIMARY_MODEL   → high-quality tasks (script generation)
 *   - DEMOFLOW_SECONDARY_MODEL → cheaper / vision tasks (vision resolution,
 *                                  validation, moderation, fallback generation)
 *
 * If unset, defaults depend on whether OpenRouter is being used (detected by
 * the absence of OPENAI_API_KEY and presence of OPENROUTER_API_KEY).
 */

export function isOpenRouter(): boolean {
  return !process.env.OPENAI_API_KEY && !!process.env.OPENROUTER_API_KEY;
}

/** Model used for script generation (primary, higher-quality path). */
export function getPrimaryModel(): string {
  const envModel = process.env.DEMOFLOW_PRIMARY_MODEL;
  if (envModel) return envModel;
  const prefix = isOpenRouter() ? "openai/" : "";
  return `${prefix}gpt-4.1`;
}

/**
 * Model used for vision, validation, moderation, and fallback generation.
 * This is the cheaper secondary model.
 */
export function getSecondaryModel(): string {
  const envModel = process.env.DEMOFLOW_SECONDARY_MODEL;
  if (envModel) return envModel;
  const prefix = isOpenRouter() ? "openai/" : "";
  return `${prefix}gpt-4.1-mini`;
}
