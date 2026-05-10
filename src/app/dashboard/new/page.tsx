"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardNavbar from "@/components/dashboard-navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, ArrowLeft, Lock } from "lucide-react";

interface Usage {
  tier: string;
  quota: number;
  used: number;
  remaining: number;
}

export default function NewVideoPage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"none" | "cookies" | "storageState">("none");
  const [cookiesJson, setCookiesJson] = useState("");
  const [storageStateJson, setStorageStateJson] = useState("");
  const [captureTier, setCaptureTier] = useState<"laptop" | "hd" | "qhd" | "uhd">("laptop");
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setUsage(data);
      });
  }, []);

  async function handleGenerate() {
    if (!url || !description) return;
    setError("");
    setLoading(true);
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
      if (res.status === 402) {
        setShowUpgrade(true);
        setLoading(false);
        return;
      }
      if (data.jobId) {
        router.push(`/dashboard/jobs/${data.jobId}`);
      } else {
        setLoading(false);
        setError(data.error || "Failed to start generation.");
      }
    } catch {
      setLoading(false);
      setError("Failed to start generation. Make sure the server is running.");
    }
  }

  const canGenerate = usage ? usage.remaining > 0 : true;

  return (
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white">
      <DashboardNavbar usage={usage} />

      <main className="flex-1 max-w-2xl mx-auto w-full px-6 py-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <div className="mb-8">
          <h1 className="font-heading text-3xl font-extrabold mb-2">New video</h1>
          <p className="text-zinc-400">Paste a URL and describe the flow to generate a cinematic demo.</p>
        </div>

        {!canGenerate && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-red-400 font-medium text-sm">You&apos;ve reached your video limit.</p>
              <p className="text-red-400/70 text-sm">Upgrade to continue generating videos.</p>
            </div>
          </div>
        )}

        <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-2">Website URL</label>
            <Input
              placeholder="https://stripe.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading || !canGenerate}
              className="h-12 bg-black/40 border-white/10 text-white placeholder:text-zinc-600 rounded-xl focus-visible:ring-purple-500/50"
            />
            <p className="text-xs text-zinc-600 mt-1.5">Must be a publicly accessible URL.</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-2">Description</label>
            <Textarea
              placeholder="Example: scroll to pricing section, click View pricing, then highlight the Pro plan"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={loading || !canGenerate}
              rows={4}
              className="bg-black/40 border-white/10 text-white placeholder:text-zinc-600 resize-none rounded-xl focus-visible:ring-purple-500/50"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowAuth(!showAuth)}
              className="flex items-center gap-2 text-sm font-medium text-purple-400 hover:text-purple-300 transition-colors"
            >
              <Lock className="w-4 h-4" />
              {showAuth ? "Hide" : "This site requires login"}
            </button>

            {showAuth && (
              <div className="mt-4 space-y-4 rounded-2xl bg-black/30 border border-white/5 p-5">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Authentication
                  </label>
                  <select
                    value={authMode}
                    onChange={(e) => setAuthMode(e.target.value as typeof authMode)}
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
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
              Resolution
            </label>
            <select
              value={captureTier}
              onChange={(e) => setCaptureTier(e.target.value as typeof captureTier)}
              disabled={loading}
              className="w-full rounded-xl bg-white/5 border border-white/10 text-white px-4 py-2.5 text-sm outline-none focus:border-purple-500/50 transition-colors"
            >
              <option value="laptop" className="bg-zinc-900">Laptop (1440×900) — Best for UI</option>
              <option value="hd" className="bg-zinc-900">Full HD (1920×1080)</option>
              <option value="qhd" className="bg-zinc-900">QHD (2560×1440)</option>
              <option value="uhd" className="bg-zinc-900">UHD (3840×2160)</option>
            </select>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          <Button
            onClick={handleGenerate}
            disabled={loading || !url || !description || !canGenerate}
            className="w-full h-14 font-heading text-lg font-bold rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 disabled:opacity-50 transition-all shadow-[0_0_30px_rgba(99,102,241,0.3)] hover:shadow-[0_0_40px_rgba(99,102,241,0.5)] border-0"
          >
            {loading ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Starting generation...
              </div>
            ) : (
              "Generate video"
            )}
          </Button>
        </div>

        {/* Upgrade Modal */}
        {showUpgrade && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
            <div className="w-full max-w-md rounded-2xl bg-[#0f0f13] border border-white/10 p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6 text-purple-400" />
              </div>
              <h2 className="font-heading text-2xl font-bold mb-2">You&apos;re out of videos</h2>
              <p className="text-zinc-400 text-sm mb-6">
                You&apos;ve used all your free videos. Upgrade to a paid plan to keep generating demos.
              </p>
              <div className="space-y-3">
                <a
                  href="/pricing"
                  className="block w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-sm shadow-[0_0_20px_rgba(99,102,241,0.3)]"
                >
                  View plans
                </a>
                <button
                  onClick={() => setShowUpgrade(false)}
                  className="block w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-sm font-medium"
                >
                  Maybe later
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
