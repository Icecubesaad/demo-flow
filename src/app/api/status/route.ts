import { NextResponse } from "next/server";
import { getJob, listJobsForUser } from "@/lib/job-store";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";

const TESTING = process.env.TESTING_MODE === "true";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");

  // Resolve userId from header or session
  let userId: string | null = request.headers.get("x-user-id");

  if (!userId) {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) userId = user.id;
  }

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // List all jobs for user if no jobId specified
  if (!jobId) {
    const jobs = await listJobsForUser(userId);
    return NextResponse.json(jobs);
  }

  // In non-testing environments, try Supabase first as the single source of truth
  if (!TESTING) {
    try {
      const admin = createAdminClient();
      const { data: row } = await admin
        .from("jobs")
        .select("id, status, progress, url, description, video_url, error_message, error_code, failure_category, failure_details, diagnostic_trace_url, site_classification, created_at")
        .eq("id", jobId)
        .eq("user_id", userId)
        .maybeSingle();
      if (row) {
        return NextResponse.json({
          id: row.id,
          status: row.status,
          progress: row.progress,
          url: row.url,
          description: row.description,
          videoUrl: row.video_url ?? undefined,
          error: row.error_message ?? undefined,
          errorCode: row.error_code ?? undefined,
          failureCategory: row.failure_category ?? undefined,
          failureDetails: row.failure_details ?? undefined,
          diagnosticTraceUrl: row.diagnostic_trace_url ?? undefined,
          siteClassification: typeof row.site_classification === "string" ? row.site_classification : row.site_classification?.kind,
          createdAt: new Date(row.created_at).getTime(),
        });
      }
    } catch (err) {
      console.warn("[api/status] Supabase query failed, falling back to local files:", err);
    }
  }

  // Get specific job — fallback to local cache/disk
  const job = getJob(jobId);
  if (job) {
    if (TESTING || job.userId === userId) {
      return NextResponse.json(job);
    }
    // Fallback: verify ownership via Supabase if userId doesn't match locally
    try {
      const admin = createAdminClient();
      const { data } = await admin.from("jobs").select("id").eq("id", jobId).eq("user_id", userId).single();
      if (data) return NextResponse.json(job);
    } catch {
      // Supabase unavailable; trust local job if it exists
      return NextResponse.json(job);
    }
  }

  return NextResponse.json({ error: "Job not found" }, { status: 404 });
}
