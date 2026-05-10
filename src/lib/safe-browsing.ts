interface SafeBrowsingResponse {
  matches?: Array<{ threatType: string }>;
}

export async function checkUrlSafety(
  url: string
): Promise<{ safe: true } | { safe: false; threats: string[] }> {
  const key = process.env.GOOGLE_SAFE_BROWSING_KEY;
  if (!key) {
    console.warn("[SafeBrowsing] GOOGLE_SAFE_BROWSING_KEY not set, skipping check");
    return { safe: true };
  }

  const endpoint = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${key}`;
  const body = {
    client: { clientId: "demoflow", clientVersion: "1.0" },
    threatInfo: {
      threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
      platformTypes: ["ANY_PLATFORM"],
      threatEntryTypes: ["URL"],
      threatEntries: [{ url }],
    },
  };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.warn(`[SafeBrowsing] API returned ${res.status}, failing open`);
      return { safe: true };
    }
    const data = (await res.json()) as SafeBrowsingResponse;
    if (data.matches && data.matches.length > 0) {
      return {
        safe: false,
        threats: data.matches.map((m) => m.threatType),
      };
    }
    return { safe: true };
  } catch (err) {
    console.warn(
      `[SafeBrowsing] Error checking URL: ${err instanceof Error ? err.message : err}`
    );
    return { safe: true };
  }
}
