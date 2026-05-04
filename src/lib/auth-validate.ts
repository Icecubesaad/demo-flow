export interface Cookie {
  name: string;
  value: string;
  domain: string;
  path?: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
}

export function validateCookies(cookies: unknown): {
  ok: boolean;
  errors: string[];
  cleaned?: Cookie[];
} {
  const errors: string[] = [];

  if (!Array.isArray(cookies)) {
    return { ok: false, errors: ["Cookies must be a JSON array"] };
  }

  const cleaned: Cookie[] = [];
  for (let i = 0; i < cookies.length; i++) {
    const c = cookies[i] as Record<string, unknown>;
    if (!c.name || typeof c.name !== "string") {
      errors.push(`Cookie[${i}]: missing or invalid "name"`);
      continue;
    }
    if (!c.value || typeof c.value !== "string") {
      errors.push(`Cookie[${i}]: missing or invalid "value"`);
      continue;
    }
    if (!c.domain || typeof c.domain !== "string") {
      errors.push(`Cookie[${i}]: missing or invalid "domain"`);
      continue;
    }
    cleaned.push({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: typeof c.path === "string" ? c.path : undefined,
      expires: typeof c.expires === "number" ? c.expires : undefined,
      httpOnly: typeof c.httpOnly === "boolean" ? c.httpOnly : undefined,
      secure: typeof c.secure === "boolean" ? c.secure : undefined,
      sameSite:
        c.sameSite === "Strict" || c.sameSite === "Lax" || c.sameSite === "None"
          ? c.sameSite
          : undefined,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, cleaned: cleaned.length > 0 ? cleaned : undefined };
  }
  return { ok: true, errors: [], cleaned };
}

export function validateStorageState(state: unknown): {
  ok: boolean;
  errors: string[];
  cleaned?: object;
} {
  const errors: string[] = [];

  if (!state || typeof state !== "object") {
    return { ok: false, errors: ["StorageState must be a JSON object"] };
  }

  const s = state as Record<string, unknown>;
  const hasCookies = Array.isArray(s.cookies) && s.cookies.length > 0;
  const hasOrigins = Array.isArray(s.origins) && s.origins.length > 0;

  if (!hasCookies && !hasOrigins) {
    errors.push(
      'StorageState must have at least one of "cookies" or "origins" arrays with entries'
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, errors: [], cleaned: state };
}
