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
      <div className="min-h-screen flex flex-col bg-[#07080a] text-white">
        <DashboardNavbar />
        <main className="flex-1 flex flex-col items-center justify-center px-6">
          <div className="w-16 h-16 rounded-lg flex items-center justify-center mb-6 bg-[#0d0d0d] border border-[#242728]">
            <AlertCircle className="w-8 h-8 text-[#9c9c9d]" />
          </div>
          <h1 className="text-heading-lg text-[#f4f4f6] mb-2">Job not found</h1>
          <p className="text-body-sm text-[#9c9c9d] mb-6">This video generation job doesn&apos;t exist or you don&apos;t have access.</p>
          <Button
            onClick={() => router.push("/dashboard")}
            variant="secondary"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to dashboard
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#07080a] text-white">
      <DashboardNavbar />

      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 text-body-sm text-[#9c9c9d] hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <h1 className="text-heading-xl text-[#f4f4f6] mb-1">Video generation</h1>
        <p className="text-body-sm text-[#9c9c9d] mb-8 truncate">{job?.description ?? "Loading..."}</p>

        {!job ? (
          <div className="space-y-8">
            {/* Stepper skeleton */}
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute left-6 right-6 top-5 h-px -z-10 bg-[#242728]" />
              {STATUS_STEPS.map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 rounded-full scale-90 bg-[#07080a] border border-[#242728] text-[#9c9c9d]" />
                </div>
              ))}
            </div>
            <div className="rounded-lg p-5 bg-[#0d0d0d] border border-[#242728]">
              <div className="flex justify-between text-body-sm-strong mb-3">
                <span className="animate-pulse text-[#9c9c9d]">Loading status...</span>
              </div>
              <Progress value={0} className="h-2.5" />
            </div>
          </div>
        ) : job.status === "error" ? (
          <div className="p-6 rounded-lg text-center space-y-4 bg-[#0d0d0d] border border-[#242728]">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#101111] border border-[#242728]">
              <AlertCircle className="w-6 h-6 text-[#ff6161]" />
            </div>
            <div>
              <h3 className="text-heading-md text-[#ff6161] mb-1">Generation failed</h3>
              <p className="text-body-sm text-[#9c9c9d]">
                {job.error || "An unexpected error occurred during the generation process."}
              </p>
            </div>
            <Button
              onClick={() => router.push("/dashboard/new")}
              variant="secondary"
            >
              <RotateCcw className="w-4 h-4 mr-2" /> Try again
            </Button>
          </div>
        ) : job.status === "complete" && job.videoUrl ? (
          <div className="space-y-6 animate-in zoom-in-95 duration-700">
            <div className="p-6 rounded-lg flex items-center gap-4 bg-[#0d0d0d] border border-[#242728]">
              <CheckCircle2 className="w-6 h-6 shrink-0 text-[#59d499]" />
              <div>
                <h3 className="text-body-strong text-[#59d499]">Your video is ready!</h3>
                <p className="text-body-sm text-[#9c9c9d]">Cinematic effects applied automatically.</p>
              </div>
            </div>

            <div className="relative rounded-lg overflow-hidden bg-[#0d0d0d] border border-[#242728]">
              <div className="h-10 flex items-center px-4 bg-[#121212] border-b border-[#242728]">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#FF5F57]" />
                  <div className="w-3 h-3 rounded-full bg-[#FEBC2E]" />
                  <div className="w-3 h-3 rounded-full bg-[#28C840]" />
                </div>
                <span className="absolute left-1/2 -translate-x-1/2 text-caption-md font-mono text-[#9c9c9d]">
                  demo_flow_final.mp4
                </span>
              </div>
              <div className="aspect-video bg-[#07080a]">
                <video
                  src={`/api/download?jobId=${jobId}`}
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
                href={`/api/download?jobId=${jobId}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors"
              >
                <Download className="w-4 h-4" /> Download MP4
              </a>
              <Button
                onClick={() => router.push("/dashboard/new")}
                variant="secondary"
              >
                Generate another
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Stepper */}
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute left-6 right-6 top-5 h-px -z-10 bg-[#242728]" />
              <div
                className="absolute left-6 top-5 h-px -z-10 transition-all duration-1000 ease-out"
                style={{
                  width: `calc(${Math.max(0, currentStep / (STATUS_STEPS.length - 1)) * 100}% - 48px)`,
                  background: 'linear-gradient(90deg, #ff6161 0%, #57c1ff 100%)'
                }}
              />
              {STATUS_STEPS.map((step, i) => (
                <div key={step} className="flex flex-col items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-caption-md font-medium transition-all duration-500 ${
                      i < currentStep
                        ? "scale-100"
                        : i === currentStep
                        ? "scale-110"
                        : "scale-90"
                    }`}
                    style={{
                      backgroundColor: i <= currentStep ? '#ffffff' : '#07080a',
                      color: i <= currentStep ? '#07080a' : '#9c9c9d',
                      border: `1px solid ${i <= currentStep ? '#ffffff' : '#242728'}`
                    }}
                  >
                    {i < currentStep ? "✓" : i + 1}
                  </div>
                  <span
                    className="text-caption-md font-medium max-w-[90px] text-center leading-tight transition-colors duration-500"
                    style={{ color: i <= currentStep ? '#ffffff' : '#9c9c9d' }}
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
            <div className="rounded-lg p-5 bg-[#0d0d0d] border border-[#242728]">
              <div className="flex justify-between text-body-sm-strong mb-3">
                <span className="animate-pulse text-white">
                  {STATUS_LABELS[job.status]}
                </span>
                <span className="font-mono text-[#9c9c9d]">{STATUS_PROGRESS[job.status]}%</span>
              </div>
              <Progress value={STATUS_PROGRESS[job.status]} className="h-2.5" />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
