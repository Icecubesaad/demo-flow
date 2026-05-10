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
  generating_script: "bg-purple-500/20 text-purple-400",
  executing_flow: "bg-blue-500/20 text-blue-400",
  rendering_video: "bg-indigo-500/20 text-indigo-400",
  applying_motion_blur: "bg-pink-500/20 text-pink-400",
  complete: "bg-emerald-500/20 text-emerald-400",
  error: "bg-red-500/20 text-red-400",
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
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white">
      <DashboardNavbar usage={usage} />

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8">
        {/* Free trial banner */}
        {showTrialBanner && (
          <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-purple-600/20 to-indigo-600/20 border border-purple-500/20 flex items-center justify-between">
            <div className="text-sm">
              <span className="font-semibold text-purple-300">You have {usage.remaining} free video{usage.remaining === 1 ? "" : "s"} remaining.</span>{" "}
              <span className="text-zinc-400">Upgrade for unlimited generations.</span>
            </div>
            <button
              onClick={() => router.push("/pricing")}
              className="px-3 py-1.5 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/30 text-sm font-medium transition-colors"
            >
              Upgrade
            </button>
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <h1 className="font-heading text-2xl font-bold">Your videos</h1>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="rounded-lg bg-white/5 border border-white/10 text-white text-sm px-3 py-2 outline-none focus:border-purple-500/50"
          >
            <option value="all" className="bg-zinc-900">All</option>
            <option value="complete" className="bg-zinc-900">Complete</option>
            <option value="failed" className="bg-zinc-900">Failed</option>
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-6">
              <Film className="w-8 h-8 text-zinc-500" />
            </div>
            <h2 className="font-heading text-xl font-bold mb-2">No videos yet</h2>
            <p className="text-zinc-400 text-sm mb-6 max-w-sm">
              Generate your first cinematic demo video by pasting a URL and describing the flow.
            </p>
            <button
              onClick={() => router.push("/dashboard/new")}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-sm shadow-[0_0_20px_rgba(99,102,241,0.3)]"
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
                className="group p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between mb-3">
                  <Badge className={`${STATUS_BADGE[job.status]} border-0 text-xs`}>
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
                          className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors"
                          title="Watch"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => handleCopyLink(job.videoUrl!, e)}
                          className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors"
                          title="Copy link"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <a
                          href={job.videoUrl}
                          download
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white transition-colors inline-flex"
                          title="Download"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </>
                    )}
                    <button
                      onClick={(e) => handleDelete(job.id, e)}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-zinc-400 hover:text-red-400 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm font-medium text-white truncate mb-1">{job.description}</p>
                <p className="text-xs text-zinc-500 truncate mb-3">{job.url}</p>
                <p className="text-xs text-zinc-600">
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
