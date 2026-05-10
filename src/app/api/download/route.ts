import { NextResponse } from "next/server";
import { getJob } from "@/lib/job-store";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");

  if (!jobId) {
    return NextResponse.json(
      { error: "jobId is required" },
      { status: 400 }
    );
  }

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

  // Verify ownership via Supabase (returns 404 on not-found to avoid leaking existence)
  const admin = createAdminClient();
  const { data: dbJob } = await admin
    .from("jobs")
    .select("status, video_url")
    .eq("id", jobId)
    .eq("user_id", userId)
    .single();

  if (!dbJob) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (dbJob.status !== "complete" || !dbJob.video_url) {
    return NextResponse.json(
      { error: "Video not ready" },
      { status: 404 }
    );
  }

  return NextResponse.redirect(dbJob.video_url, 302);
}
