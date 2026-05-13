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
    <div className="min-h-screen flex flex-col bg-[#07080a] text-white">
      <DashboardNavbar usage={usage} />

      <main className="flex-1 max-w-2xl mx-auto w-full px-6 py-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 text-body-sm text-[#9c9c9d] hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <div className="mb-8">
          <h1 className="text-display-lg text-[#f4f4f6] mb-2">New video</h1>
          <p className="text-body-md text-[#cdcdcd]">Paste a URL and describe the flow to generate a cinematic demo.</p>
        </div>

        {!canGenerate && (
          <div className="mb-6 p-4 rounded-lg flex items-start gap-3 bg-[#0d0d0d] border border-[#242728]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#ff6161]" />
            <div>
              <p className="text-body-sm-strong text-[#ff6161]">You&apos;ve reached your video limit.</p>
              <p className="text-body-sm text-[#9c9c9d]">Upgrade to continue generating videos.</p>
            </div>
          </div>
        )}

        <div className="rounded-lg p-6 space-y-6 bg-[#0d0d0d] border border-[#242728]">
          <div>
            <label className="block text-body-sm-strong text-[#f4f4f6] mb-2">Website URL</label>
            <Input
              placeholder="https://stripe.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading || !canGenerate}
              className="h-12"
            />
            <p className="text-caption-md text-[#9c9c9d] mt-1.5">Must be a publicly accessible URL.</p>
          </div>

          <div>
            <label className="block text-body-sm-strong text-[#f4f4f6] mb-2">Description</label>
            <Textarea
              placeholder="Example: scroll to pricing section, click View pricing, then highlight the Pro plan"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={loading || !canGenerate}
              rows={4}
              className="resize-none"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowAuth(!showAuth)}
              className="flex items-center gap-2 text-body-sm-strong text-[#9c9c9d] hover:text-white transition-colors"
            >
              <Lock className="w-4 h-4" />
              {showAuth ? "Hide" : "This site requires login"}
            </button>

            {showAuth && (
              <div className="mt-4 space-y-4 rounded-lg p-5 bg-[#101111] border border-[#242728]">
                <div>
                  <label className="block text-caption-sm uppercase tracking-wider text-[#9c9c9d] mb-2">
                    Authentication
                  </label>
                  <select
                    value={authMode}
                    onChange={(e) => setAuthMode(e.target.value as typeof authMode)}
                    className="w-full rounded-md px-4 py-2.5 text-body-sm outline-none transition-colors bg-[#121212] border border-[#242728] text-white"
                  >
                    <option value="none" className="bg-[#0d0d0d]">Public Pages Only (No Auth)</option>
                    <option value="cookies" className="bg-[#0d0d0d]">Inject Cookies Array</option>
                    <option value="storageState" className="bg-[#0d0d0d]">Inject Playwright StorageState</option>
                  </select>
                </div>

                {authMode === "cookies" && (
                  <Textarea
                    placeholder='[{"name":"session","value":"abc123","domain":".example.com"}]'
                    value={cookiesJson}
                    onChange={(e) => setCookiesJson(e.target.value)}
                    disabled={loading}
                    rows={4}
                    className="resize-none font-mono text-caption-md"
                  />
                )}

                {authMode === "storageState" && (
                  <Textarea
                    placeholder='{"cookies":[...],"origins":[...]}'
                    value={storageStateJson}
                    onChange={(e) => setStorageStateJson(e.target.value)}
                    disabled={loading}
                    rows={6}
                    className="resize-none font-mono text-caption-md"
                  />
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-caption-sm uppercase tracking-wider text-[#9c9c9d] mb-2">
              Resolution
            </label>
            <select
              value={captureTier}
              onChange={(e) => setCaptureTier(e.target.value as typeof captureTier)}
              disabled={loading}
              className="w-full rounded-md px-4 py-2.5 text-body-sm outline-none transition-colors bg-[#101111] border border-[#242728] text-white"
            >
              <option value="laptop" className="bg-[#0d0d0d]">Laptop (1440×900) — Best for UI</option>
              <option value="hd" className="bg-[#0d0d0d]">Full HD (1920×1080)</option>
              <option value="qhd" className="bg-[#0d0d0d]">QHD (2560×1440)</option>
              <option value="uhd" className="bg-[#0d0d0d]">UHD (3840×2160)</option>
            </select>
          </div>

          {error && (
            <div className="p-4 rounded-lg text-body-sm bg-[#101111] border border-[#242728] text-[#ff6161]">
              {error}
            </div>
          )}

          <Button
            onClick={handleGenerate}
            disabled={loading || !url || !description || !canGenerate}
            className="w-full h-14 text-button-md"
          >
            {loading ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full animate-spin border-2 border-[#242728] border-t-[#07080a]" />
                Starting generation...
              </div>
            ) : (
              "Generate video"
            )}
          </Button>
        </div>

        {/* Upgrade Modal */}
        {showUpgrade && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center backdrop-blur-sm px-4 bg-[rgba(0,0,0,0.8)]">
            <div className="w-full max-w-md rounded-lg p-8 text-center bg-[#0d0d0d] border border-[#242728]">
              <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 bg-[#101111] border border-[#242728]">
                <AlertTriangle className="w-6 h-6 text-[#ff6161]" />
              </div>
              <h2 className="text-heading-lg text-[#f4f4f6] mb-2">You&apos;re out of videos</h2>
              <p className="text-body-sm text-[#9c9c9d] mb-6">
                You&apos;ve used all your free videos. Upgrade to a paid plan to keep generating demos.
              </p>
              <div className="space-y-3">
                <a
                  href="/pricing"
                  className="block w-full py-3 rounded-md transition-all text-button-md bg-white text-black hover:bg-[#e8e8e8]"
                >
                  View plans
                </a>
                <button
                  onClick={() => setShowUpgrade(false)}
                  className="block w-full py-3 rounded-md transition-colors text-button-md bg-[#101111] border border-[#242728] text-white hover:bg-[#121212]"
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
