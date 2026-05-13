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
    // Verify ownership
    const admin = createAdminClient();
    const { data } = await admin.from("jobs").select("id").eq("id", jobId).eq("user_id", userId).single();
    if (data) return NextResponse.json(job);
  }

  return NextResponse.json({ error: "Job not found" }, { status: 404 });
}
