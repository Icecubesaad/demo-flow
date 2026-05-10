"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import DashboardNavbar from "@/components/dashboard-navbar";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft, RotateCcw, Download, CheckCircle2, AlertCircle } from "lucide-react";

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

const STATUS_STEPS: JobStatus[] = [
  "generating_script",
  "executing_flow",
  "rendering_video",
  "applying_motion_blur",
  "complete",
];

const STATUS_LABELS: Record<JobStatus, string> = {
  generating_script: "Analyzing your site...",
  executing_flow: "Recording user flow...",
  rendering_video: "Rendering cinematic video...",
  applying_motion_blur: "Applying motion blur...",
  complete: "Done!",
  error: "Something went wrong",
};

const STATUS_PROGRESS: Record<JobStatus, number> = {
  generating_script: 15,
  executing_flow: 40,
  rendering_video: 80,
  applying_motion_blur: 90,
  complete: 100,
  error: 0,
};

function getStepIndex(status: JobStatus): number {
  const idx = STATUS_STEPS.indexOf(status);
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
      if (res.status === 404) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch status");
      const data = await res.json();
      setJob(data);
      pollErrorCount.current = 0;
      if (data.status === "complete" || data.status === "error") {
        setLoading(false);
      }
    } catch {
      pollErrorCount.current += 1;
      if (pollErrorCount.current > 5) {
        setJob((prev) =>
          prev
            ? { ...prev, status: "error", error: "Lost connection to server while polling status." }
            : null
        );
        setLoading(false);
      }
    }
  }, [jobId]);

  useEffect(() => {
    if (!jobId) return;
    pollStatus();
  }, [jobId, pollStatus]);

  useEffect(() => {
    if (!jobId || !loading) return;
    const interval = setInterval(pollStatus, 2000);
    return () => clearInterval(interval);
  }, [jobId, loading, pollStatus]);

  const currentStep = job ? getStepIndex(job.status) : -1;

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-[#05050A] text-white">
        <DashboardNavbar />
        <main className="flex-1 flex flex-col items-center justify-center px-6">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-6">
            <AlertCircle className="w-8 h-8 text-zinc-500" />
          </div>
          <h1 className="font-heading text-2xl font-bold mb-2">Job not found</h1>
          <p className="text-zinc-400 text-sm mb-6">This video generation job doesn&apos;t exist or you don&apos;t have access.</p>
          <Button
            onClick={() => router.push("/dashboard")}
            variant="outline"
            className="border-white/10 bg-white/5 hover:bg-white/10 text-white"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to dashboard
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white">
      <DashboardNavbar />

      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <h1 className="font-heading text-2xl font-bold mb-1">Video generation</h1>
        <p className="text-zinc-400 text-sm mb-8 truncate">{job?.description ?? "Loading..."}</p>

        {!job || loading ? (
          <div className="space-y-8">
            {/* Stepper skeleton */}
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute left-6 right-6 top-5 h-0.5 bg-white/10 -z-10" />
              {STATUS_STEPS.map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-black border border-white/20 text-zinc-500 scale-90" />
                </div>
              ))}
            </div>
            <div className="bg-black/40 rounded-xl p-5 border border-white/5">
              <div className="flex justify-between text-sm font-medium mb-3">
                <span className="text-purple-400 animate-pulse">Loading status...</span>
              </div>
              <Progress value={0} className="h-2.5 bg-white/5" />
            </div>
          </div>
        ) : job.status === "error" ? (
          <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/20">
              <AlertCircle className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <h3 className="text-red-400 font-bold text-lg mb-1">Generation failed</h3>
              <p className="text-red-400/80 text-sm">
                {job.error || "An unexpected error occurred during the generation process."}
              </p>
            </div>
            <Button
              onClick={() => router.push("/dashboard/new")}
              className="bg-white/5 hover:bg-white/10 border border-white/10 text-white"
            >
              <RotateCcw className="w-4 h-4 mr-2" /> Try again
            </Button>
          </div>
        ) : job.status === "complete" && job.videoUrl ? (
          <div className="space-y-6 animate-in zoom-in-95 duration-700">
            <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <h3 className="text-emerald-400 font-bold">Your video is ready!</h3>
                <p className="text-emerald-400/70 text-sm">Cinematic effects applied automatically.</p>
              </div>
            </div>

            <div className="relative rounded-2xl overflow-hidden shadow-[0_30px_80px_rgba(0,0,0,0.6)] border border-white/10 bg-[#0f0f13]">
              <div className="h-10 bg-white/[0.03] border-b border-white/5 flex items-center px-4">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#FF5F57]" />
                  <div className="w-3 h-3 rounded-full bg-[#FEBC2E]" />
                  <div className="w-3 h-3 rounded-full bg-[#28C840]" />
                </div>
                <span className="absolute left-1/2 -translate-x-1/2 text-xs font-mono text-zinc-500">
                  demo_flow_final.mp4
                </span>
              </div>
              <div className="aspect-video bg-black">
                <video
                  src={job.videoUrl}
                  controls
                  autoPlay
                  loop
                  muted
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <a
                href={job.videoUrl}
                download
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-white to-zinc-200 text-black hover:scale-105 active:scale-95 transition-all font-heading font-bold text-sm shadow-[0_0_20px_rgba(255,255,255,0.2)]"
              >
                <Download className="w-4 h-4" /> Download MP4
              </a>
              <Button
                onClick={() => router.push("/dashboard/new")}
                className="bg-white/5 hover:bg-white/10 border border-white/10 text-white"
              >
                Generate another
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Stepper */}
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute left-6 right-6 top-5 h-0.5 bg-white/10 -z-10" />
              <div
                className="absolute left-6 top-5 h-0.5 bg-gradient-to-r from-purple-500 to-blue-500 -z-10 transition-all duration-1000 ease-out"
                style={{
                  width: `calc(${Math.max(0, currentStep / (STATUS_STEPS.length - 1)) * 100}% - 48px)`,
                }}
              />
              {STATUS_STEPS.map((step, i) => (
                <div key={step} className="flex flex-col items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-500 shadow-xl ${
                      i < currentStep
                        ? "bg-gradient-to-r from-purple-500 to-blue-500 text-white scale-100"
                        : i === currentStep
                        ? "bg-white text-purple-600 scale-110 shadow-[0_0_20px_rgba(255,255,255,0.3)]"
                        : "bg-black border border-white/20 text-zinc-500 scale-90"
                    }`}
                  >
                    {i < currentStep ? "✓" : i + 1}
                  </div>
                  <span
                    className={`text-xs font-medium max-w-[90px] text-center leading-tight transition-colors duration-500 ${
                      i <= currentStep ? "text-white" : "text-zinc-600"
                    }`}
                  >
                    {step === "generating_script"
                      ? "AI Scripting"
                      : step === "executing_flow"
                      ? "Browser Automation"
                      : step === "rendering_video"
                      ? "Remotion Render"
                      : step === "applying_motion_blur"
                      ? "Cinematic Polish"
                      : "Delivery"}
                  </span>
                </div>
              ))}
            </div>

            {/* Progress */}
            <div className="bg-black/40 rounded-xl p-5 border border-white/5">
              <div className="flex justify-between text-sm font-medium mb-3">
                <span className="text-purple-400 animate-pulse">
                  {STATUS_LABELS[job.status]}
                </span>
                <span className="text-zinc-400 font-mono">{STATUS_PROGRESS[job.status]}%</span>
              </div>
              <Progress value={STATUS_PROGRESS[job.status]} className="h-2.5 bg-white/5" />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
