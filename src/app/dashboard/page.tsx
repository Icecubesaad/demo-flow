"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardNavbar from "@/components/dashboard-navbar";
import { Badge } from "@/components/ui/badge";
import { Play, Trash2, Copy, Download, Film } from "lucide-react";

type JobStatus =
  | "generating_script"
  | "executing_flow"
  | "rendering_video"
  | "applying_motion_blur"
  | "complete"
  | "error";

interface Job {
  id: string;
  status: JobStatus;
  progress: number;
  url: string;
  description: string;
  videoUrl?: string;
  error?: string;
  createdAt: number;
}

interface Usage {
  tier: string;
  quota: number;
  used: number;
  remaining: number;
}

const STATUS_BADGE: Record<JobStatus, string> = {
  generating_script: "",
  executing_flow: "",
  rendering_video: "",
  applying_motion_blur: "",
  complete: "",
  error: "",
};

const STATUS_LABEL: Record<JobStatus, string> = {
  generating_script: "Generating",
  executing_flow: "Browsing",
  rendering_video: "Rendering",
  applying_motion_blur: "Polishing",
  complete: "Ready",
  error: "Failed",
};

export default function Dashboard() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [filter, setFilter] = useState<"all" | "complete" | "failed">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/status").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/user/profile").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([jobData, profileData]) => {
        if (Array.isArray(jobData)) setJobs(jobData);
        if (profileData) setUsage(profileData);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filteredJobs = jobs.filter((j) => {
    if (filter === "complete") return j.status === "complete";
    if (filter === "failed") return j.status === "error";
    return true;
  });

  async function handleDelete(jobId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this job?")) return;
    // No delete API yet; just remove from local state for now
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  }

  function handleCopyLink(url: string, e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
  }

  const showTrialBanner = usage && usage.tier === "free" && usage.remaining > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#07080a] text-white">
      <DashboardNavbar usage={usage} />

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8">
        {/* Free trial banner */}
        {showTrialBanner && (
          <div className="mb-6 p-4 rounded-lg flex items-center justify-between bg-[#0d0d0d] border border-[#242728]">
            <div className="text-body-sm">
              <span className="font-medium text-[#f4f4f6]">You have {usage.remaining} free video{usage.remaining === 1 ? "" : "s"} remaining.</span>{" "}
              <span className="text-[#9c9c9d]">Upgrade for unlimited generations.</span>
            </div>
            <button
              onClick={() => router.push("/pricing")}
              className="px-4 py-2 rounded-md text-button-md bg-[#101111] border border-[#242728] text-white hover:bg-[#121212] transition-colors"
            >
              Upgrade
            </button>
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <h1 className="text-heading-xl text-[#f4f4f6]">Your videos</h1>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="rounded-md text-body-sm px-3 py-2 outline-none bg-[#101111] border border-[#242728] text-white"
          >
            <option value="all" className="bg-[#0d0d0d]">All</option>
            <option value="complete" className="bg-[#0d0d0d]">Complete</option>
            <option value="failed" className="bg-[#0d0d0d]">Failed</option>
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-6 h-6 rounded-full animate-spin border-2 border-[#242728] border-t-white" />
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-lg flex items-center justify-center mb-6 bg-[#0d0d0d] border border-[#242728]">
              <Film className="w-8 h-8 text-[#9c9c9d]" />
            </div>
            <h2 className="text-heading-lg text-[#f4f4f6] mb-2">No videos yet</h2>
            <p className="text-body-sm text-[#9c9c9d] mb-6 max-w-sm">
              Generate your first cinematic demo video by pasting a URL and describing the flow.
            </p>
            <button
              onClick={() => router.push("/dashboard/new")}
              className="px-6 py-3 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors"
            >
              Generate your first video
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                onClick={() => router.push(`/dashboard/jobs/${job.id}`)}
                className="group p-5 rounded-lg transition-all cursor-pointer bg-[#0d0d0d] border border-[#242728] hover:bg-[#101111]"
              >
                <div className="flex items-start justify-between mb-3">
                  <Badge variant={job.status === "complete" ? "success" : job.status === "error" ? "error" : "info"} className="text-caption-sm">
                    {STATUS_LABEL[job.status]}
                  </Badge>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {job.videoUrl && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(job.videoUrl, "_blank");
                          }}
                          className="p-1.5 rounded-md transition-colors text-[#9c9c9d] hover:text-white"
                          title="Watch"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => handleCopyLink(job.videoUrl!, e)}
                          className="p-1.5 rounded-md transition-colors text-[#9c9c9d] hover:text-white"
                          title="Copy link"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <a
                          href={job.videoUrl}
                          download
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded-md transition-colors inline-flex text-[#9c9c9d] hover:text-white"
                          title="Download"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </>
                    )}
                    <button
                      onClick={(e) => handleDelete(job.id, e)}
                      className="p-1.5 rounded-md transition-colors text-[#9c9c9d] hover:text-white"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-body-sm-strong text-white truncate mb-1">{job.description}</p>
                <p className="text-caption-md text-[#9c9c9d] truncate mb-3">{job.url}</p>
                <p className="text-caption-sm text-[#6a6b6c]">
                  {new Date(job.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
