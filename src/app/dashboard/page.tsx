"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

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

const STATUS_LABELS: Record<JobStatus, string> = {
  generating_script: "Generating automation script...",
  executing_flow: "Executing browser flow...",
  rendering_video: "Rendering cinematic video...",
  applying_motion_blur: "Applying motion blur...",
  complete: "Complete!",
  error: "Error",
};

const STATUS_STEPS: JobStatus[] = [
  "generating_script",
  "executing_flow",
  "rendering_video",
  "applying_motion_blur",
  "complete",
];

function getStepIndex(status: JobStatus): number {
  const idx = STATUS_STEPS.indexOf(status);
  return idx === -1 ? 0 : idx;
}

export default function Dashboard() {
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(false);

  const pollStatus = useCallback(async () => {
    if (!jobId) return;
    try {
      const res = await fetch(`/api/status?jobId=${jobId}`);
      const data = await res.json();
      setJob(data);
      if (data.status === "complete" || data.status === "error") {
        setLoading(false);
      }
    } catch {
      // ignore poll errors
    }
  }, [jobId]);

  useEffect(() => {
    if (!jobId || !loading) return;
    const interval = setInterval(pollStatus, 2000);
    return () => clearInterval(interval);
  }, [jobId, loading, pollStatus]);

  async function handleGenerate() {
    if (!url || !description) return;
    setLoading(true);
    setJob(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, description }),
      });
      const data = await res.json();
      if (data.jobId) {
        setJobId(data.jobId);
        // Initial poll
        setTimeout(pollStatus, 500);
      } else {
        setLoading(false);
      }
    } catch {
      setLoading(false);
    }
  }

  const currentStep = job ? getStepIndex(job.status) : -1;

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a12] text-white">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center font-bold text-sm">
            DF
          </div>
          <span className="font-semibold text-lg">DemoFlow AI</span>
        </Link>
        <Badge variant="outline" className="text-zinc-400 border-zinc-700">
          Local PoC
        </Badge>
      </nav>

      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-12">
        <h1 className="text-3xl font-bold mb-2">Generate Demo Video</h1>
        <p className="text-zinc-400 mb-8">
          Paste a website URL and describe the user flow you want to demo.
        </p>

        {/* Input Form */}
        <div className="space-y-4 mb-8">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Website URL
            </label>
            <Input
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading}
              className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Flow Description
            </label>
            <Textarea
              placeholder="Sign up → connect Stripe → create first board → invite teammate"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={loading}
              rows={4}
              className="bg-white/5 border-white/10 text-white placeholder:text-zinc-600 resize-none"
            />
          </div>
          <Button
            onClick={handleGenerate}
            disabled={loading || !url || !description}
            className="w-full py-6 text-base font-semibold bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-50"
          >
            {loading ? "Generating..." : "Generate Video"}
          </Button>
        </div>

        {/* Progress */}
        {job && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-6 space-y-6">
            {/* Step indicators */}
            <div className="flex items-center justify-between">
              {STATUS_STEPS.map((step, i) => (
                <div key={step} className="flex flex-col items-center gap-1">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      i < currentStep
                        ? "bg-green-500 text-white"
                        : i === currentStep
                        ? "bg-purple-500 text-white animate-pulse"
                        : "bg-white/10 text-zinc-500"
                    }`}
                  >
                    {i < currentStep ? "✓" : i + 1}
                  </div>
                  <span className="text-[10px] text-zinc-500 max-w-[80px] text-center leading-tight">
                    {step === "generating_script"
                      ? "Script"
                      : step === "executing_flow"
                      ? "Execute"
                      : step === "rendering_video"
                      ? "Render"
                      : step === "applying_motion_blur"
                      ? "Blur"
                      : "Done"}
                  </span>
                </div>
              ))}
            </div>

            {/* Progress bar */}
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-zinc-400">
                  {STATUS_LABELS[job.status]}
                </span>
                <span className="text-zinc-400">{job.progress}%</span>
              </div>
              <Progress value={job.progress} className="h-2" />
            </div>

            {/* Error */}
            {job.status === "error" && (
              <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                {job.error || "An error occurred during generation."}
              </div>
            )}

            {/* Download */}
            {job.status === "complete" && job.videoUrl && (
              <div className="text-center space-y-4">
                <div className="text-4xl">🎬</div>
                <p className="text-zinc-300">Your cinematic demo video is ready!</p>
                <a
                  href={job.videoUrl}
                  download
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 transition-all font-semibold shadow-lg shadow-purple-500/25"
                >
                  ⬇️ Download MP4
                </a>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="px-6 py-8 border-t border-white/10 text-center text-zinc-500 text-sm">
        DemoFlow AI — Local Proof-of-Concept
      </footer>
    </div>
  );
}
