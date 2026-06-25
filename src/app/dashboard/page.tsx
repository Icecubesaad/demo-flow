"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardNavbar from "@/components/dashboard-navbar";
import { Badge } from "@/components/ui/badge";
import { Play, Trash2, Copy, Download, Film, Plus, Search, Sparkles } from "lucide-react";

type JobStatus = "pending" | "generating_script" | "executing_flow" | "rendering_video" | "applying_motion_blur" | "complete" | "error";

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

const STATUS_LABEL: Record<JobStatus, string> = {
  pending: "Queued",
  generating_script: "Scripting",
  executing_flow: "Capturing",
  rendering_video: "Rendering",
  applying_motion_blur: "Polishing",
  complete: "Ready",
  error: "Failed",
};

function statusVariant(s: JobStatus) {
  if (s === "complete") return "emerald" as const;
  if (s === "error") return "error" as const;
  return "info" as const;
}

const SWATCHES = [
  "linear-gradient(135deg,#635bff,#0a2540)",
  "linear-gradient(135deg,#ea2804,#ec4899)",
  "linear-gradient(135deg,#7c3aed,#06b6d4)",
  "linear-gradient(135deg,#f59e0b,#ec4899)",
  "linear-gradient(135deg,#059669,#06b6d4)",
  "linear-gradient(135deg,#000,#7c3aed)",
];

export default function Dashboard() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [filter, setFilter] = useState<"all" | "complete" | "failed" | "in_progress">("all");
  const [query, setQuery] = useState("");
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

  const filteredJobs = jobs
    .filter((j) => {
      if (filter === "complete") return j.status === "complete";
      if (filter === "failed") return j.status === "error";
      if (filter === "in_progress") return !["complete", "error"].includes(j.status);
      return true;
    })
    .filter((j) => {
      if (!query) return true;
      const q = query.toLowerCase();
      return j.url.toLowerCase().includes(q) || j.description.toLowerCase().includes(q);
    });

  async function handleDelete(jobId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this job?")) return;
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  }

  function handleCopyLink(url: string, e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
  }

  const showTrialBanner = usage && usage.tier === "free" && usage.remaining > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <DashboardNavbar usage={usage} />

      <main className="flex-1 max-w-[1280px] mx-auto w-full px-6 py-10">
        {showTrialBanner && (
          <div className="mb-8 relative overflow-hidden rounded-2xl p-6 bg-[var(--surface-dark)] text-white">
            <div className="absolute inset-0 colorful-mesh opacity-40" aria-hidden />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-white/15 backdrop-blur-md">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-body-sm-strong text-white">
                    {usage!.remaining} free video{usage!.remaining === 1 ? "" : "s"} left on the Hobby plan.
                  </p>
                  <p className="text-body-sm text-white/75">Upgrade to Pro for 4K, no watermarks, and a priority lane.</p>
                </div>
              </div>
              <button
                onClick={() => router.push("/pricing")}
                className="h-10 px-5 rounded-full bg-white text-[var(--ink)] text-button-sm font-semibold hover:bg-white/90 transition-colors"
              >
                Upgrade to Pro →
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-display-md">Your library</h1>
            <p className="mt-1 text-body-md text-[var(--charcoal)]">
              {jobs.length === 0 ? "No videos yet — generate your first one." : `${jobs.length} video${jobs.length === 1 ? "" : "s"} so far`}
            </p>
          </div>
          <button
            onClick={() => router.push("/dashboard/new")}
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-[var(--primary)] text-white text-button-md font-semibold hover:bg-[var(--primary-deep)] transition-colors shadow-[0_4px_14px_rgb(234_40_4_/0.25)]"
          >
            <Plus className="w-4 h-4" /> New video
          </button>
        </div>

        {/* Filter rail */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--surface-bone)]">
            {([
              { key: "all", label: "All" },
              { key: "in_progress", label: "In progress" },
              { key: "complete", label: "Ready" },
              { key: "failed", label: "Failed" },
            ] as const).map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`h-8 px-4 rounded-full text-button-sm transition-colors ${
                  filter === f.key
                    ? "bg-[var(--surface-card)] text-[var(--ink)] shadow-sm"
                    : "text-[var(--charcoal)] hover:text-[var(--ink)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ash)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by URL or description"
              className="w-full h-10 pl-11 pr-4 rounded-full bg-[var(--surface-card)] border border-[var(--hairline)] text-body-sm placeholder:text-[var(--ash)] focus:outline-none focus:border-[var(--hairline-strong)]"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] overflow-hidden">
                <div className="aspect-[4/3] bg-[var(--surface-bone)] animate-pulse" />
                <div className="p-5 space-y-2">
                  <div className="h-4 w-2/3 rounded-full bg-[var(--surface-bone)] animate-pulse" />
                  <div className="h-3 w-1/2 rounded-full bg-[var(--surface-bone)] animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--hairline)] p-12 lg:p-20 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-[var(--surface-bone)] flex items-center justify-center mb-5">
              <Film className="w-7 h-7 text-[var(--charcoal)]" />
            </div>
            <h2 className="font-display text-[32px] leading-[1.05] font-bold tracking-tight mb-3">
              {query || filter !== "all" ? "No videos match." : "Make something cinematic."}
            </h2>
            <p className="text-body-md text-[var(--charcoal)] max-w-md mx-auto mb-7">
              {query || filter !== "all"
                ? "Try clearing the search or switching filters."
                : "Paste a URL, describe the flow, and we&apos;ll have your first cinematic demo ready in 2–5 minutes."}
            </p>
            <button
              onClick={() => router.push("/dashboard/new")}
              className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--primary)] text-white text-button-md font-semibold hover:bg-[var(--primary-deep)] transition-colors"
            >
              <Plus className="w-4 h-4" /> Generate your first video
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredJobs.map((job, i) => (
              <div
                key={job.id}
                onClick={() => router.push(`/dashboard/jobs/${job.id}`)}
                className="group rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] overflow-hidden cursor-pointer hover:shadow-[0_20px_40px_rgb(0_0_0/0.06)] transition-all"
              >
                <div
                  className="relative aspect-[4/3] overflow-hidden"
                  style={{ background: SWATCHES[i % SWATCHES.length] }}
                >
                  <div className="absolute inset-0 grain opacity-25 mix-blend-overlay" />
                  {job.status === "complete" && job.videoUrl ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full bg-white/95 text-[var(--ink)] flex items-center justify-center shadow-[0_10px_30px_rgb(0_0_0/0.3)] group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
                      </div>
                    </div>
                  ) : job.status === "error" ? (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <span className="text-white/80 font-display text-[20px]">render failed</span>
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="px-3 py-1.5 rounded-full bg-white/95 text-[var(--ink)] text-caption-md font-mono inline-flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
                        {STATUS_LABEL[job.status]}…
                      </div>
                    </div>
                  )}
                  <div className="absolute top-3 left-3">
                    <Badge variant={statusVariant(job.status)}>{STATUS_LABEL[job.status]}</Badge>
                  </div>
                  <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {job.videoUrl && (
                      <>
                        <IconBtn onClick={(e) => handleCopyLink(job.videoUrl!, e)} title="Copy link"><Copy className="w-3.5 h-3.5" /></IconBtn>
                        <a href={job.videoUrl} download onClick={(e) => e.stopPropagation()} className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-white/95 text-[var(--ink)] hover:bg-white"><Download className="w-3.5 h-3.5" /></a>
                      </>
                    )}
                    <IconBtn onClick={(e) => handleDelete(job.id, e)} title="Delete"><Trash2 className="w-3.5 h-3.5" /></IconBtn>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-body-sm-strong text-[var(--ink)] line-clamp-1 mb-1">{job.description}</p>
                  <p className="text-caption-md text-[var(--charcoal)] font-mono truncate">{job.url}</p>
                  <p className="mt-2 text-caption-sm text-[var(--ash)]">
                    {new Date(job.createdAt).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function IconBtn({ children, onClick, title }: { children: React.ReactNode; onClick: (e: React.MouseEvent) => void; title: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-white/95 text-[var(--ink)] hover:bg-white transition-colors"
    >
      {children}
    </button>
  );
}
