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

  // Get specific job — first try local cache, then verify ownership via Supabase
  const job = getJob(jobId);
  if (job) {
    if (TESTING) {
      // In testing mode, skip Supabase ownership check
      return NextResponse.json(job);
    }
    // If local job has userId, we can verify ownership without Supabase
    if (job.userId === userId) {
      return NextResponse.json(job);
    }
    // Fallback: verify via Supabase
    try {
      const admin = createAdminClient();
      const { data } = await admin.from("jobs").select("id").eq("id", jobId).eq("user_id", userId).single();
      if (data) return NextResponse.json(job);
    } catch {
      // Supabase unavailable; trust local job if it exists
      return NextResponse.json(job);
    }
  }

  // Fallback: in multi-instance deployments (or after the local file cache
  // has been cleared) the job may exist only in Supabase. Read it directly.
  if (!TESTING) {
    try {
      const admin = createAdminClient();
      const { data: row } = await admin
        .from("jobs")
        .select("id, status, progress, url, description, video_url, error_message, error_code, created_at")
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
          createdAt: new Date(row.created_at).getTime(),
        });
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json({ error: "Job not found" }, { status: 404 });
}
