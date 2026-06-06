import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(request: Request) {
  const token = request.headers.get("X-Cron-Token");
  if (token !== process.env.CRON_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const CUTOFF = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const dir = path.join(process.cwd(), "videos");
  let deleted = 0;

  for (const id of fs.readdirSync(dir)) {
    const sub = path.join(dir, id);
    try {
      if (fs.statSync(sub).mtimeMs < CUTOFF) {
        fs.rmSync(sub, { recursive: true, force: true });
        deleted++;
      }
    } catch { }
  }

  return NextResponse.json({ ok: true, deleted });
}
