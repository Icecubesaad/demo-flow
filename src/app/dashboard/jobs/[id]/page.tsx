"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardNavbar from "@/components/dashboard-navbar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, RotateCcw, Download, CheckCircle2, AlertCircle, Copy, Share2, Sparkles } from "lucide-react";

type JobStatus =
  | "pending"
  | "generating_script"
  | "executing_flow"
  | "rendering_video"
  | "applying_motion_blur"
  | "complete"
  | "error"
  | "canceled";

interface Job {
  id: string;
  status: JobStatus;
  progress: number;
  url: string;
  description: string;
  videoUrl?: string;
  error?: string;
  errorCode?: string;
  failureCategory?: string;
  failureDetails?: string;
  siteClassification?: string;
  createdAt: number;
}

const STATUS_STEPS: { key: JobStatus; title: string; sub: string }[] = [
  { key: "pending",              title: "Queued",              sub: "Waiting for a worker to pick up the job" },
  { key: "generating_script",    title: "AI scripting",        sub: "Reading your site & planning the flow" },
  { key: "executing_flow",       title: "Browser capture",     sub: "Headless Chromium recording the run" },
  { key: "rendering_video",      title: "Remotion render",     sub: "Encoding the cinematic timeline" },
  { key: "applying_motion_blur", title: "Cinematic polish",    sub: "Motion blur, easing, color pass" },
  { key: "complete",             title: "Delivery",            sub: "Final MP4 ready & emailed" },
];

const STATUS_LABELS: Record<JobStatus, string> = {
  pending: "Queued — waiting for a worker...",
  generating_script: "Analyzing your site...",
  executing_flow: "Recording user flow...",
  rendering_video: "Rendering cinematic video...",
  applying_motion_blur: "Applying motion blur...",
  complete: "Done!",
  error: "Something went wrong",
  canceled: "Canceled",
};

const STATUS_PROGRESS: Record<JobStatus, number> = {
  pending: 2,
  generating_script: 15,
  executing_flow: 40,
  rendering_video: 75,
  applying_motion_blur: 92,
  complete: 100,
  error: 0,
  canceled: 0,
};

function getStepIndex(status: JobStatus): number {
  const idx = STATUS_STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

export default function JobStatusPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.id as string;

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const pollErrorCount = useRef(0);

  const pollStatus = useCallback(async () => {
    if (!jobId) return;
    try {
      const res = await fetch(`/api/status?jobId=${jobId}`);
      if (res.status === 404) { setNotFound(true); setLoading(false); return; }
      if (!res.ok) throw new Error("Failed to fetch status");
      const data = await res.json();
      setJob(data);
      pollErrorCount.current = 0;
      if (data.status === "complete" || data.status === "error") setLoading(false);
    } catch {
      pollErrorCount.current += 1;
      if (pollErrorCount.current > 5) {
        setJob((prev) => prev ? { ...prev, status: "error", error: "Lost connection to server while polling status." } : null);
        setLoading(false);
      }
    }
  }, [jobId]);

  useEffect(() => {
    if (!jobId || !loading) return;
    // eslint-disable-next-line
    pollStatus();
    const interval = setInterval(pollStatus, 2000);
    return () => clearInterval(interval);
  }, [jobId, loading, pollStatus]);

  const currentStep = job ? getStepIndex(job.status) : -1;

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
        <DashboardNavbar />
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6 bg-[var(--surface-bone)]">
            <AlertCircle className="w-7 h-7 text-[var(--charcoal)]" />
          </div>
          <h1 className="font-display text-[40px] font-extrabold mb-2">Job not found</h1>
          <p className="text-body-md text-[var(--charcoal)] mb-7 max-w-sm">
            This video doesn&apos;t exist or has expired. Try generating a new one from the library.
          </p>
          <Button onClick={() => router.push("/dashboard")} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to library
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <DashboardNavbar />

      <main className="flex-1 max-w-[1180px] mx-auto w-full px-6 py-10">
        <button
          onClick={() => router.push("/dashboard")}
          className="inline-flex items-center gap-2 text-body-sm text-[var(--charcoal)] hover:text-[var(--ink)] transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to library
        </button>

        <div className="mb-8">
          <h1 className="text-display-md">
            {job?.status === "complete" ? "Your video is ready." :
             job?.status === "error" ? "Render failed." :
             "Rendering in progress…"}
          </h1>
          <p className="mt-1 text-body-md text-[var(--charcoal)] truncate">
            {job?.description ?? "Loading details…"}
          </p>
          {job?.url && (
            <div className="mt-3 inline-flex items-center gap-2 px-3 h-7 rounded-full bg-[var(--surface-bone)] text-caption-md font-mono text-[var(--charcoal)]">
              {job.url}
            </div>
          )}
        </div>

        {!job ? (
          <SkeletonState />
        ) : job.status === "error" || job.status === "canceled" ? (
          <ErrorState job={job} onRetry={() => router.push("/dashboard/new")} />
        ) : job.status === "complete" && job.videoUrl ? (
          <CompleteState jobId={jobId} videoUrl={job.videoUrl} onAgain={() => router.push("/dashboard/new")} />
        ) : (
          <ProgressState job={job} currentStep={currentStep} />
        )}
      </main>
    </div>
  );
}

/* --------------------- States --------------------- */

function SkeletonState() {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--hairline)] p-8 animate-pulse">
        <div className="h-3 w-1/3 rounded-full bg-[var(--surface-bone)] mb-4" />
        <div className="h-2 w-full rounded-full bg-[var(--surface-bone)]" />
      </div>
      <div className="aspect-video rounded-3xl bg-[var(--surface-bone)] animate-pulse" />
    </div>
  );
}

function ProgressState({ job, currentStep }: { job: Job; currentStep: number }) {
  const pct = STATUS_PROGRESS[job.status];
  return (
    <div className="space-y-6">
      <div className="relative rounded-3xl overflow-hidden p-8 lg:p-10 bg-[var(--surface-dark)] text-white">
        <div className="absolute inset-0 hero-mesh opacity-90" aria-hidden />
        <div className="absolute inset-0 grain opacity-15 mix-blend-overlay" aria-hidden />

        <div className="relative">
          <div className="flex items-center justify-between mb-5">
            <span className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-caption-md">
              <Sparkles className="w-3 h-3" />
              {STATUS_LABELS[job.status]}
            </span>
            <span className="font-mono text-caption-md text-white/80">{pct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${pct}%`,
                background: "linear-gradient(90deg, #fff 0%, #ffd28a 50%, #ff9a7a 100%)",
              }}
            />
          </div>
          <div className="mt-3 text-body-sm text-white/80">
            Most renders finish in 2–5 minutes. We&apos;ll email you when it&apos;s ready.
          </div>
        </div>
      </div>

      {/* Steps */}
      <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--hairline)] p-3">
        <ol>
          {STATUS_STEPS.map((s, i) => {
            const done = i < currentStep;
            const active = i === currentStep;
            return (
              <li key={s.key} className="flex gap-4 p-4 rounded-2xl">
                <div className="relative shrink-0">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-button-sm font-mono font-semibold transition-all ${
                      done
                        ? "bg-[var(--surface-dark)] text-white"
                        : active
                        ? "bg-[var(--primary)] text-white"
                        : "bg-[var(--surface-bone)] text-[var(--charcoal)]"
                    }`}
                  >
                    {done ? "✓" : i + 1}
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className="absolute top-9 left-1/2 -translate-x-1/2 w-px h-[calc(100%-12px)] bg-[var(--hairline)]" />
                  )}
                </div>
                <div className="pb-2">
                  <div className={`text-body-md ${done || active ? "text-[var(--ink)] font-semibold" : "text-[var(--charcoal)]"}`}>
                    {s.title}
                    {active && (
                      <span className="ml-2 inline-flex items-center gap-1 text-caption-sm text-[var(--primary)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse" />
                        in progress
                      </span>
                    )}
                  </div>
                  <div className="text-caption-md text-[var(--charcoal)]">{s.sub}</div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function CompleteState({ jobId, videoUrl, onAgain }: { jobId: string; videoUrl: string; onAgain: () => void }) {
  function copyLink() {
    const link = `${window.location.origin}/dashboard/jobs/${jobId}`;
    navigator.clipboard.writeText(link);
  }
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="rounded-3xl p-5 lg:p-6 bg-[var(--surface-card)] border border-[var(--hairline)] flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-green-50 text-[var(--success)]">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <div className="text-body-strong text-[var(--ink)]">Render complete</div>
          <div className="text-body-sm text-[var(--charcoal)]">Cinematic motion blur applied. Ready to download or share.</div>
        </div>
      </div>

      <div className="relative rounded-3xl overflow-hidden bg-[var(--surface-dark)] ring-1 ring-[var(--hairline)] shadow-[0_20px_60px_rgb(0_0_0/0.1)]">
        <div className="h-10 px-4 flex items-center gap-3 border-b border-white/10 bg-black/40">
          <div className="flex gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
            <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
            <span className="w-3 h-3 rounded-full bg-[#28c840]" />
          </div>
          <span className="absolute left-1/2 -translate-x-1/2 text-code-sm font-mono text-white/60">demoflow_final.mp4</span>
        </div>
        <div className="aspect-video bg-black">
          <video
            src={`/api/download?jobId=${jobId}`}
            controls
            autoPlay
            loop
            playsInline
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          href={`/api/download?jobId=${jobId}`}
          className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--primary)] text-white text-button-md font-semibold hover:bg-[var(--primary-deep)] transition-colors shadow-[0_4px_14px_rgb(234_40_4_/0.25)]"
        >
          <Download className="w-4 h-4" /> Download MP4
        </a>
        <Button onClick={copyLink} variant="outline" size="lg">
          <Copy className="w-4 h-4 mr-2" /> Copy share link
        </Button>
        <Button onClick={onAgain} variant="ghost" size="lg">
          <Share2 className="w-4 h-4 mr-2" /> Generate another
        </Button>
      </div>
    </div>
  );
}

function recoveryCopy(job: Job): string {
  switch (job.errorCode) {
    case "AUTH_REQUIRED":
    case "AUTH_EXPIRED":
      return "Reconnect the login session, then try again.";
    case "BOT_PROTECTION_DETECTED":
      return "This site is outside the current beta. Try a public product page or request Studio manual review.";
    case "CANVAS_UNSUPPORTED":
    case "IFRAME_UNSUPPORTED":
      return "This workflow is not reliable in the current beta. Try a standard HTML page or a simpler dashboard route.";
    case "TARGET_NOT_FOUND":
    case "TARGET_NOT_ACTIONABLE":
    case "MODEL_UNCERTAIN":
      return "Try a more specific prompt with the exact page, button, or section name.";
    case "USER_CANCELED":
      return "This queued job was canceled before execution. No successful-video credit was consumed.";
    default:
      return "Try again with a clearer flow. Studio users can request manual rescue with this job id.";
  }
}

function ErrorState({ job, onRetry }: { job: Job; onRetry: () => void }) {
  const retryMakesSense = !["BOT_PROTECTION_DETECTED", "CANVAS_UNSUPPORTED", "IFRAME_UNSUPPORTED"].includes(job.errorCode ?? "");
  return (
    <div className="rounded-3xl p-10 text-center bg-[var(--surface-card)] border border-[var(--hairline)]">
      <div className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center bg-red-50 mb-5">
        <AlertCircle className="w-7 h-7 text-[var(--error)]" />
      </div>
      <h3 className="font-display text-[28px] font-bold mb-2">Generation failed</h3>
      <p className="text-body-md text-[var(--charcoal)] mb-7 max-w-md mx-auto">
        {job.error || "An unexpected error occurred during the render. Please try again — your quota was not consumed."}
      </p>
      <div className="max-w-lg mx-auto text-left rounded-2xl bg-[var(--surface-bone)] border border-[var(--hairline)] p-5 mb-6">
        <div className="grid sm:grid-cols-2 gap-3 text-caption-md">
          <div>
            <div className="uppercase tracking-[0.1em] text-[var(--charcoal)]">Code</div>
            <div className="font-mono text-[var(--ink)]">{job.errorCode || "UNKNOWN"}</div>
          </div>
          <div>
            <div className="uppercase tracking-[0.1em] text-[var(--charcoal)]">Category</div>
            <div className="font-mono text-[var(--ink)]">{job.failureCategory || "unknown"}</div>
          </div>
        </div>
        <div className="mt-4 text-body-sm text-[var(--charcoal)]">{recoveryCopy(job)}</div>
        {job.siteClassification && (
          <div className="mt-3 text-caption-md text-[var(--charcoal)]">
            Site classification: <span className="font-mono text-[var(--ink)]">{job.siteClassification}</span>
          </div>
        )}
      </div>
      {retryMakesSense && (
        <Button onClick={onRetry} size="lg">
          <RotateCcw className="w-4 h-4 mr-2" /> Try again
        </Button>
      )}
    </div>
  );
}

