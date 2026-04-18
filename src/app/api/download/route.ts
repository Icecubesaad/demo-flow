import { NextResponse } from "next/server";
import { getJob } from "@/lib/job-store";
import fs from "fs";
import path from "path";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");

  if (!jobId) {
    return NextResponse.json(
      { error: "jobId is required" },
      { status: 400 }
    );
  }

  const job = getJob(jobId);
  if (!job || job.status !== "complete") {
    return NextResponse.json(
      { error: "Video not ready" },
      { status: 404 }
    );
  }

  const filePath = path.join(process.cwd(), "videos", jobId, "final.mp4");
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Video file not found" },
      { status: 404 }
    );
  }

  const fileBuffer = fs.readFileSync(filePath);

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": "video/mp4",
      "Content-Disposition": `attachment; filename="demoflow-${jobId}.mp4"`,
      "Content-Length": fileBuffer.length.toString(),
    },
  });
}
