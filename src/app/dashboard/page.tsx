"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"none" | "cookies" | "storageState">("none");
  const [cookiesJson, setCookiesJson] = useState("");
  const [storageStateJson, setStorageStateJson] = useState("");
  const [captureTier, setCaptureTier] = useState<"laptop" | "hd" | "qhd" | "uhd">("laptop");
  const pollErrorCount = useRef(0);

  const pollStatus = useCallback(async () => {
    if (!jobId) return;
    try {
      const res = await fetch(`/api/status?jobId=${jobId}`);
      if (!res.ok) throw new Error("Failed to fetch status");
      const data = await res.json();
      setJob(data);
      pollErrorCount.current = 0; // reset on success

      if (data.status === "complete" || data.status === "error") {
        setLoading(false);
      }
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
    const interval = setInterval(pollStatus, 2000);
    return () => clearInterval(interval);
  }, [jobId, loading, pollStatus]);

  async function handleGenerate() {
    if (!url || !description) return;
    setLoading(true);
    setJob(null);
    pollErrorCount.current = 0;
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          description,
          auth: authMode !== "none"
            ? {
                mode: authMode,
                cookies: authMode === "cookies" ? JSON.parse(cookiesJson || "[]") : undefined,
                storageState: authMode === "storageState" ? JSON.parse(storageStateJson || "{}") : undefined,
              }
            : undefined,
          captureTier,
        }),
      });
      const data = await res.json();
      if (data.jobId) {
        setJobId(data.jobId);
        setTimeout(pollStatus, 500);
      } else {
        setLoading(false);
      }
    } catch (err) {
      setLoading(false);
      alert("Failed to start generation. Make sure the server is running.");
    }
  }

  const currentStep = job ? getStepIndex(job.status) : -1;

  return (
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white relative overflow-hidden">
      {/* Dynamic Background Glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-purple-600/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-blue-600/20 blur-[120px] rounded-full pointer-events-none" />

      {/* Navbar */}
      <nav className="flex items-center justify-between px-8 py-5 border-b border-white/5 backdrop-blur-md relative z-10">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-blue-500 flex items-center justify-center font-heading font-bold text-lg shadow-[0_0_20px_rgba(99,102,241,0.4)] group-hover:shadow-[0_0_30px_rgba(99,102,241,0.6)] transition-all">
            DF
          </div>
          <span className="font-heading font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70">
            DemoFlow AI
          </span>
        </Link>
        <Badge variant="outline" className="text-zinc-400 border-zinc-700 bg-white/5 backdrop-blur-md px-3 py-1">
          Early Access
        </Badge>
      </nav>

      <main className="flex-1 max-w-3xl mx-auto w-full px-6 flex flex-col justify-center relative z-10 min-h-[calc(100vh-100px)] py-8">
        <div className="text-center mb-10">
          <h1 className="font-heading text-4xl md:text-5xl font-extrabold mb-4 tracking-tight">
            Generate a <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-indigo-400 to-blue-400">Cinematic Demo</span>
          </h1>
          <p className="font-sans text-base md:text-lg text-zinc-400 max-w-xl mx-auto leading-relaxed">
            Enter a URL and describe the flow. We handle the automation, recording, and rendering.
          </p>
        </div>

        {/* Input Form Card */}
        <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl mb-8 transition-all hover:bg-white/[0.04]">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-2">
                Website URL
              </label>
              <Input
                placeholder="https://demo.vercel.store"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={loading}
                className="h-12 bg-black/40 border-white/10 text-white placeholder:text-zinc-600 rounded-xl focus-visible:ring-purple-500/50"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-2">
                Workflow Prompt
              </label>
              <Textarea
                placeholder='E.g., "Search for a shirt, click the first result, and add it to the cart."'
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={loading}
                rows={4}
                className="bg-black/40 border-white/10 text-white placeholder:text-zinc-600 resize-none rounded-xl focus-visible:ring-purple-500/50"
              />
            </div>
            
            {/* Advanced Settings Toggle */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowAuth(!showAuth)}
                className="flex items-center gap-2 text-sm font-medium text-purple-400 hover:text-purple-300 transition-colors"
              >
                <span className={`transition-transform duration-300 ${showAuth ? "rotate-90" : ""}`}>▸</span>
                Advanced Settings
              </button>
              
              <div className={`grid transition-all duration-300 ease-in-out ${showAuth ? "grid-rows-[1fr] opacity-100 mt-4" : "grid-rows-[0fr] opacity-0"}`}>
                <div className="overflow-hidden">
                  <div className="space-y-4 rounded-2xl bg-black/30 border border-white/5 p-6">
                    {/* Capture Tier */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                        Resolution Tier
                      </label>
                      <select
                        value={captureTier}
                        onChange={(e) => setCaptureTier(e.target.value as any)}
                        className="w-full rounded-xl bg-white/5 border border-white/10 text-white px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-colors"
                      >
                        <option value="laptop" className="bg-zinc-900">Laptop (1440×900) — Best for UI</option>
                        <option value="hd" className="bg-zinc-900">Full HD (1920×1080)</option>
                        <option value="qhd" className="bg-zinc-900">QHD (2560×1440)</option>
                        <option value="uhd" className="bg-zinc-900">UHD (3840×2160)</option>
                      </select>
                    </div>

                    {/* Auth Mode */}
                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                        Authentication
                      </label>
                      <select
                        value={authMode}
                        onChange={(e) => setAuthMode(e.target.value as any)}
                        className="w-full rounded-xl bg-white/5 border border-white/10 text-white px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-colors"
                      >
                        <option value="none" className="bg-zinc-900">Public Pages Only (No Auth)</option>
                        <option value="cookies" className="bg-zinc-900">Inject Cookies Array</option>
                        <option value="storageState" className="bg-zinc-900">Inject Playwright StorageState</option>
                      </select>
                    </div>

                    {authMode === "cookies" && (
                      <Textarea
                        placeholder='[{"name":"session","value":"abc123","domain":".example.com"}]'
                        value={cookiesJson}
                        onChange={(e) => setCookiesJson(e.target.value)}
                        disabled={loading}
                        rows={4}
                        className="bg-black/50 border-white/10 text-white placeholder:text-zinc-600 resize-none font-mono text-xs rounded-xl"
                      />
                    )}

                    {authMode === "storageState" && (
                      <Textarea
                        placeholder='{"cookies":[...],"origins":[...]}'
                        value={storageStateJson}
                        onChange={(e) => setStorageStateJson(e.target.value)}
                        disabled={loading}
                        rows={6}
                        className="bg-black/50 border-white/10 text-white placeholder:text-zinc-600 resize-none font-mono text-xs rounded-xl"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <Button
              onClick={handleGenerate}
              disabled={loading || !url || !description}
              className="w-full h-14 font-heading text-lg font-bold rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 disabled:opacity-50 transition-all shadow-[0_0_30px_rgba(99,102,241,0.3)] hover:shadow-[0_0_40px_rgba(99,102,241,0.5)] border-0"
            >
              {loading ? (
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Generating Cinematic Demo...
                </div>
              ) : (
                "Generate Magic"
              )}
            </Button>
          </div>
        </div>

        {/* Progress & Results */}
        {job && (
          <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl animate-in slide-in-from-bottom-4 fade-in duration-500">
            {/* Pipeline Status */}
            {job.status !== "complete" && job.status !== "error" && (
              <div className="space-y-8">
                <div className="flex items-center justify-between relative px-2">
                  <div className="absolute left-6 right-6 top-5 h-0.5 bg-white/10 -z-10" />
                  <div 
                    className="absolute left-6 top-5 h-0.5 bg-gradient-to-r from-purple-500 to-blue-500 -z-10 transition-all duration-1000 ease-out" 
                    style={{ width: `calc(${Math.max(0, currentStep / (STATUS_STEPS.length - 1)) * 100}% - 48px)` }} 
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
                      <span className={`text-xs font-medium max-w-[90px] text-center leading-tight transition-colors duration-500 ${i <= currentStep ? "text-white" : "text-zinc-600"}`}>
                        {step === "generating_script" ? "AI Scripting"
                          : step === "executing_flow" ? "Browser Automation"
                          : step === "rendering_video" ? "Remotion Render"
                          : step === "applying_motion_blur" ? "Cinematic Polish"
                          : "Delivery"}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-black/40 rounded-xl p-5 border border-white/5">
                  <div className="flex justify-between text-sm font-medium mb-3">
                    <span className="text-purple-400 animate-pulse">
                      {STATUS_LABELS[job.status]}
                    </span>
                    <span className="text-zinc-400 font-mono">{job.progress}%</span>
                  </div>
                  <Progress value={job.progress} className="h-2.5 bg-white/5" />
                </div>
              </div>
            )}

            {/* Error */}
            {job.status === "error" && (
              <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20 text-center space-y-3">
                <div className="text-3xl">⚠️</div>
                <h3 className="text-red-400 font-bold text-lg">Pipeline Failed</h3>
                <p className="text-red-400/80 text-sm">
                  {job.error || "An unexpected error occurred during the generation process."}
                </p>
              </div>
            )}

            {/* Success Preview */}
            {job.status === "complete" && job.videoUrl && (
              <div className="space-y-8 animate-in zoom-in-95 duration-700">
                <div className="text-center space-y-3">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-green-400/20 to-emerald-600/20 text-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.2)] mb-2">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h3 className="font-heading text-3xl font-extrabold text-white tracking-tight">Your Demo is Ready</h3>
                  <p className="font-sans text-zinc-400 text-base max-w-md mx-auto">Cinematic effects, smooth zooms, and motion blur applied automatically.</p>
                </div>
                
                {/* Modern Video Player Wrapper */}
                <div className="relative rounded-2xl overflow-hidden shadow-[0_30px_80px_rgba(0,0,0,0.6),0_0_40px_rgba(99,102,241,0.2)] border border-white/10 bg-[#0f0f13] group transition-all duration-500 hover:shadow-[0_30px_90px_rgba(0,0,0,0.7),0_0_60px_rgba(99,102,241,0.3)]">
                  {/* macOS style Title Bar */}
                  <div className="h-10 bg-white/[0.03] border-b border-white/5 flex items-center px-4 backdrop-blur-xl relative z-20">
                    <div className="flex gap-2">
                      <div className="w-3 h-3 rounded-full bg-[#FF5F57] shadow-sm shadow-[#FF5F57]/50" />
                      <div className="w-3 h-3 rounded-full bg-[#FEBC2E] shadow-sm shadow-[#FEBC2E]/50" />
                      <div className="w-3 h-3 rounded-full bg-[#28C840] shadow-sm shadow-[#28C840]/50" />
                    </div>
                    <span className="absolute left-1/2 -translate-x-1/2 text-xs font-mono text-zinc-500">
                      demo_flow_final.mp4
                    </span>
                  </div>
                  {/* Video Content */}
                  <div className="aspect-video relative bg-black">
                    <video 
                      src={`${job.videoUrl}#t=10`} 
                      controls 
                      autoPlay 
                      loop 
                      muted 
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                  </div>
                </div>

                <div className="flex justify-center pt-4">
                  <a
                    href={job.videoUrl}
                    download
                    className="inline-flex items-center gap-3 px-8 py-4 rounded-xl bg-gradient-to-r from-white to-zinc-200 text-black hover:scale-105 active:scale-95 transition-all font-heading font-bold text-lg shadow-[0_0_30px_rgba(255,255,255,0.3)] hover:shadow-[0_0_40px_rgba(255,255,255,0.5)]"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download MP4
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
