import dns from "dns";

function ipToInt(ip: string): number {
  return ip.split(".").reduce((a, o) => (a << 8) + parseInt(o, 10), 0) >>> 0;
}

function isPrivateIPv4(ip: string): boolean {
  const int = ipToInt(ip);
  const blocks = [
    { start: ipToInt("10.0.0.0"), mask: 8 },
    { start: ipToInt("172.16.0.0"), mask: 12 },
    { start: ipToInt("192.168.0.0"), mask: 16 },
    { start: ipToInt("127.0.0.0"), mask: 8 },
    { start: ipToInt("169.254.0.0"), mask: 16 },
    { start: ipToInt("100.64.0.0"), mask: 10 },
    { start: ipToInt("0.0.0.0"), mask: 8 },
  ];
  for (const b of blocks) {
    const maskBits = 0xffffffff << (32 - b.mask);
    if ((int & maskBits) === (b.start & maskBits)) return true;
  }
  return false;
}

function isBlockedIPv4(ip: string): boolean {
  const blocked = ["169.254.169.254", "100.100.100.200", "169.254.170.2"];
  if (blocked.includes(ip)) return true;
  return isPrivateIPv4(ip);
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::1") return true;
  if (lower.startsWith("fc")) return true; // fc00::/7
  if (lower.startsWith("fd")) return true; // fc00::/7
  if (lower.startsWith("fe80")) return true; // fe80::/10
  return false;
}

export async function validateAndResolveUrl(
  url: string
): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: "Invalid URL" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "URL must use HTTPS" };
  }

  const host = parsed.hostname;

  // Reject literal IPs
  if (/^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("0x")) {
    return { ok: false, reason: "Literal IP addresses are not allowed" };
  }

  // Resolve DNS
  const ips: string[] = [];
  try {
    const v4 = await dns.promises.resolve4(host);
    ips.push(...v4);
  } catch { /* ignore */ }
  try {
    const v6 = await dns.promises.resolve6(host);
    ips.push(...v6);
  } catch { /* ignore */ }

  if (ips.length === 0) {
    return { ok: false, reason: "Could not resolve hostname" };
  }

  for (const ip of ips) {
    if (ip.includes(":")) {
      if (isPrivateIPv6(ip)) {
        return { ok: false, reason: "URL resolves to a private IPv6 address" };
      }
    } else {
      if (isBlockedIPv4(ip)) {
        return { ok: false, reason: "URL resolves to a private or blocked IP address" };
      }
    }
  }

  return { ok: true, url };
}
