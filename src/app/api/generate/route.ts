import { NextResponse } from "next/server";
import crypto from "crypto";
import { createJob, createJobInSupabase } from "@/lib/job-store";
import { AuthOptions } from "@/lib/executor";
import { validateCookies, validateStorageState } from "@/lib/auth-validate";
import { validateAndResolveUrl } from "@/lib/url-validate";
import { checkUrlSafety } from "@/lib/safe-browsing";
import { tryAcquireSlot, releaseSlot } from "@/lib/rate-limit";
import { audit } from "@/lib/audit-log";
import { screenDescription } from "@/lib/policy-guard";
import { checkAndIncrementUsage, refundUsage } from "@/lib/usage";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";

const MAX_IDEMPOTENCY_KEY_LEN = 200;

function isValidIdempotencyKey(key: string): boolean {
  return typeof key === "string" && key.length > 0 && key.length <= MAX_IDEMPOTENCY_KEY_LEN;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { url, description, auth: rawAuth, captureTier } = body;

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

    // Resolve userId: from API key middleware header first, then session
    let userId: string | null = request.headers.get("x-user-id");
    let userEmail: string | null = null;

    if (!userId) {
      const supabase = await createServerSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
        userEmail = user.email ?? null;
      }
    } else {
      // Get email from profile for API key users
      const admin = createAdminClient();
      const { data: profile } = await admin.from("profiles").select("email").eq("id", userId).single();
      if (profile) userEmail = profile.email;
    }

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!url || !description) {
      audit({ ip, userId, url, description, status: "validation_failed", error: "url and description are required" });
      return NextResponse.json(
        { error: "url and description are required" },
        { status: 400 }
      );
    }

    // Idempotency-Key: if present and a job already exists for this user/key,
    // return the existing jobId BEFORE running validation/usage so retries are
    // free and never double-charge.
    const rawIdemKey = request.headers.get("Idempotency-Key");
    const idempotencyKey = rawIdemKey && isValidIdempotencyKey(rawIdemKey) ? rawIdemKey : null;
    if (idempotencyKey) {
      const admin = createAdminClient();
      const { data: existing } = await admin
        .from("jobs")
        .select("id")
        .eq("user_id", userId)
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();
      if (existing) {
        return NextResponse.json({ jobId: existing.id, idempotent: true }, { status: 200 });
      }
    }

    const v = await validateAndResolveUrl(url);
    if (!v.ok) {
      audit({ ip, userId, url, description, status: "validation_failed", error: v.reason });
      return NextResponse.json({ error: v.reason }, { status: 400 });
    }
    const s = await checkUrlSafety(url);
    if (!s.safe) {
      audit({ ip, userId, url, description, status: "validation_failed", error: `Unsafe URL: ${s.threats.join(", ")}` });
      return NextResponse.json(
        { error: `Unsafe URL: ${s.threats.join(", ")}` },
        { status: 400 }
      );
    }

    // Validate auth payload if provided
    let auth: AuthOptions | undefined;
    if (rawAuth && rawAuth.mode !== "none") {
      if (rawAuth.mode === "cookies") {
        const validation = validateCookies(rawAuth.cookies);
        if (!validation.ok) {
          return NextResponse.json(
            { error: `Invalid cookies: ${validation.errors.join(", ")}` },
            { status: 400 }
          );
        }
        auth = { mode: "cookies", cookies: validation.cleaned };
      } else if (rawAuth.mode === "storageState") {
        const validation = validateStorageState(rawAuth.storageState);
        if (!validation.ok) {
          return NextResponse.json(
            { error: `Invalid storageState: ${validation.errors.join(", ")}` },
            { status: 400 }
          );
        }
        auth = { mode: "storageState", storageState: validation.cleaned };
      } else if (rawAuth.mode === "browserbase") {
        auth = { mode: "browserbase", browserbaseContextId: rawAuth.browserbaseContextId };
      }
    }

    // Per-job capture tier — persisted on the job row, applied by the worker.
    // No process.env mutation: race-safe under concurrent requests.
    const validatedCaptureTier =
      captureTier && ["laptop", "hd", "qhd", "uhd"].includes(captureTier) ? captureTier : null;

    const policy = screenDescription(description);
    if (!policy.ok) {
      audit({ ip, userId, url, description, status: "validation_failed", error: policy.reason });
      return NextResponse.json({ error: policy.reason }, { status: 400 });
    }

    // Usage check
    const usage = await checkAndIncrementUsage(userId);
    if (!usage.allowed) {
      return NextResponse.json({ error: usage.reason }, { status: 402 });
    }

    const jobId = crypto.randomUUID();
    const slot = tryAcquireSlot("default", jobId);
    if (!slot.ok) {
      await refundUsage(userId);
      return NextResponse.json({ error: slot.reason }, { status: 429 });
    }

    // Insert in Supabase as status='pending'. The worker (started by
    // src/instrumentation.ts) claims the row atomically and runs the pipeline
    // outside the request lifecycle.
    let inserted: { id: string; existed: boolean };
    try {
      inserted = await createJobInSupabase(jobId, userId, url, description, {
        status: "pending",
        idempotencyKey,
        authPayload: (auth as object | undefined) ?? null,
        captureTier: validatedCaptureTier,
        reservedCreditId: usage.reservedCreditId ?? null,
      });
    } catch (err) {
      releaseSlot(jobId);
      await refundUsage(userId);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to enqueue job" },
        { status: 500 }
      );
    }

    if (inserted.existed) {
      // Idempotency race: another concurrent request already inserted this key.
      // Release the slot we just claimed and refund the usage tick. Do NOT
      // write a local job.json since we never owned this jobId.
      releaseSlot(jobId);
      await refundUsage(userId);
      return NextResponse.json({ jobId: inserted.id, idempotent: true }, { status: 200 });
    }

    // Persist locally (file cache) only after we know we own the row, so that
    // an idempotency hit doesn't leave orphan videos/<jobId>/job.json directories.
    createJob(url, description, inserted.id, "pending", userId);

    audit({ ip, userId, jobId: inserted.id, url, description, status: "started" });
    return NextResponse.json({ jobId: inserted.id }, { status: 201 });
  } catch (err) {
    console.error("[/api/generate] unhandled error:", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}
