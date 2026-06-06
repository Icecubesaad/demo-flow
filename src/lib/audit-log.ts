import fs from "fs";
import path from "path";

const AUDIT_LOG_PATH = path.join(process.cwd(), "audit.log");

export interface AuditEntry {
  ip?: string;
  apiKey?: string;
  userId?: string;
  jobId?: string;
  url?: string;
  description?: string;
  status?: string;
  error?: string;
  code?: string;
}

function hashKey(key: string | undefined): string | undefined {
  if (!key) return undefined;
  if (key.length <= 4) return key;
  return "..." + key.slice(-4);
}

export function audit(entry: AuditEntry): void {
  const record = {
    timestamp: new Date().toISOString(),
    ...entry,
    apiKey: hashKey(entry.apiKey),
  };
  try {
    fs.appendFileSync(AUDIT_LOG_PATH, JSON.stringify(record) + "\n");
  } catch (err) {
    console.warn("[Audit] Failed to write audit log:", err);
  }
}
