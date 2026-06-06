import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getJob } from "@/lib/job-store";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { createSignedDownloadUrl } from "@/lib/storage";

const TESTING = process.env.TESTING_MODE === "true";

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

  let status: string | undefined;
  let videoPath: string | undefined;

  if (TESTING) {
    // In testing mode, use local job file
    const job = getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    status = job.status;
    videoPath = job.videoUrl;
  } else {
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
    status = dbJob.status;
    videoPath = dbJob.video_url ?? undefined;
  }

  if (status !== "complete" || !videoPath) {
    return NextResponse.json(
      { error: "Video not ready" },
      { status: 404 }
    );
  }

  // Handle local:// paths (TESTING_MODE — serve file directly)
  if (videoPath.startsWith("local://")) {
    const localFilePath = videoPath.replace("local://", "");
    if (!fs.existsSync(localFilePath)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const buffer = fs.readFileSync(localFilePath);
    const ext = path.extname(localFilePath);
    const contentType = ext === ".mp4" ? "video/mp4" : ext === ".webm" ? "video/webm" : "application/octet-stream";
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${jobId}${ext}"`,
        "Content-Length": buffer.length.toString(),
      },
    });
  }

  // R2 public URL — redirect directly
  if (videoPath.startsWith("https://")) {
    return NextResponse.redirect(videoPath, 302);
  }

  // R2 key — generate a signed URL
  const signedUrl = await createSignedDownloadUrl(videoPath);
  return NextResponse.redirect(signedUrl, 302);
}
