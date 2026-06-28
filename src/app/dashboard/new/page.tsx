"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardNavbar from "@/components/dashboard-navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, ArrowLeft, Lock, Sparkles, Wand2, Monitor, Globe, ArrowRight, ShieldCheck } from "lucide-react";

interface Usage {
  tier: string;
  quota: number;
  used: number;
  reserved?: number;
  remaining: number;
}

const RES_OPTIONS = [
  { key: "laptop", w: 1440, h: 900,  label: "Laptop", hint: "Best for SaaS UIs" },
  { key: "hd",     w: 1920, h: 1080, label: "Full HD",hint: "1080p" },
  { key: "qhd",    w: 2560, h: 1440, label: "QHD",    hint: "1440p crisp" },
  { key: "uhd",    w: 3840, h: 2160, label: "4K UHD", hint: "Pro/Studio only" },
] as const;

const PROMPT_RECIPES = [
  "Scroll the hero, hover the primary CTA, then click 'Get started'.",
  "Tour the dashboard: open Overview, click Reports, hover the latest chart.",
  "Showcase pricing: scroll to the comparison table, highlight the Pro tier.",
];

export default function NewVideoPage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"none" | "cookies" | "storageState">("none");
  const [cookiesJson, setCookiesJson] = useState("");
  const [storageStateJson, setStorageStateJson] = useState("");
  const [captureTier, setCaptureTier] = useState<typeof RES_OPTIONS[number]["key"]>("laptop");
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setUsage(data); });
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
      if (res.status === 402) { setShowUpgrade(true); setLoading(false); return; }
      if (data.jobId) router.push(`/dashboard/jobs/${data.jobId}`);
      else { setLoading(false); setError(data.error || "Failed to start generation."); }
    } catch {
      setLoading(false);
      setError("Failed to start generation. Make sure the server is running.");
    }
  }

  const canGenerate = usage ? usage.remaining > 0 : true;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <DashboardNavbar usage={usage} />

      <main className="flex-1 max-w-[1180px] mx-auto w-full px-6 py-10">
        <button
          onClick={() => router.push("/dashboard")}
          className="inline-flex items-center gap-2 text-body-sm text-[var(--charcoal)] hover:text-[var(--ink)] transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to library
        </button>

        <div className="mb-10">
          <span className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-[var(--surface-bone)] text-caption-md font-mono uppercase tracking-[0.1em] text-[var(--charcoal)]">
            <Wand2 className="w-3 h-3" /> New video
          </span>
          <h1 className="mt-4 text-display-lg">
            Describe it. <span style={{ color: "var(--primary)" }}>We direct it.</span>
          </h1>
          <p className="mt-3 text-body-lg text-[var(--charcoal)] max-w-xl">
            Paste a URL and describe the flow in plain English. DemoFlow observes the page, records a bounded
            browser run, renders the cinematic video, and fails clearly when a site is outside the beta envelope.
          </p>
        </div>

        {!canGenerate && (
          <div className="mb-8 p-5 rounded-2xl flex items-start gap-3 bg-red-50 border border-red-200">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--error)]" />
            <div className="flex-1">
              <p className="text-body-sm-strong text-[var(--error)]">You&apos;ve reached your video quota.</p>
              <p className="text-body-sm text-[var(--charcoal)]">Upgrade to Pro to keep generating.</p>
            </div>
            <button onClick={() => router.push("/pricing")} className="h-9 px-4 rounded-full bg-[var(--primary)] text-white text-button-sm font-semibold hover:bg-[var(--primary-deep)]">Upgrade</button>
          </div>
        )}

        <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
          {/* Left — form card */}
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--hairline)] p-7 lg:p-9 space-y-7">
            <Field
              label="Website URL"
              hint="Best for marketing pages, docs, ecommerce browsing, and standard SaaS dashboards."
              icon={<Globe className="w-4 h-4" />}
            >
              <Input
                placeholder="https://stripe.com/pricing"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={loading || !canGenerate}
                className="h-12 font-mono"
              />
            </Field>

            <div className="rounded-2xl bg-[var(--surface-bone)] border border-[var(--hairline)] p-5 flex gap-3">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[var(--success)]" />
              <div>
                <div className="text-body-sm-strong text-[var(--ink)]">Curated beta support</div>
                <p className="mt-1 text-caption-md text-[var(--charcoal)]">
                  Works best on normal HTML websites and dashboards. CAPTCHA, aggressive bot protection,
                  canvas-native editors, and complex iframe workflows fail with a clear reason and do not consume
                  a successful-video credit.
                </p>
              </div>
            </div>

            <Field
              label="Describe the flow"
              hint="Plain English — like you&apos;d explain it to a teammate."
              icon={<Wand2 className="w-4 h-4" />}
            >
              <Textarea
                placeholder="Example: scroll to the pricing section, hover the Pro plan, then click 'Start now'."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={loading || !canGenerate}
                rows={4}
                className="resize-none"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {PROMPT_RECIPES.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setDescription(p)}
                    className="text-caption-md px-3 h-7 rounded-full bg-[var(--surface-bone)] text-[var(--charcoal)] hover:bg-[var(--canvas)] hover:text-[var(--ink)] border border-[var(--hairline)] transition-colors"
                  >
                    <Sparkles className="w-3 h-3 inline mr-1" />
                    {p.length > 48 ? p.slice(0, 48) + "…" : p}
                  </button>
                ))}
              </div>
            </Field>

            <Field
              label="Resolution"
              hint="Higher resolutions take a bit longer to render."
              icon={<Monitor className="w-4 h-4" />}
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RES_OPTIONS.map((r) => {
                  const selected = captureTier === r.key;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setCaptureTier(r.key)}
                      className={`text-left p-4 rounded-2xl border transition-all ${
                        selected
                          ? "border-[var(--hairline-strong)] bg-[var(--canvas)] shadow-[inset_0_0_0_1px_var(--ink)]"
                          : "border-[var(--hairline)] bg-[var(--surface-card)] hover:border-[var(--hairline-strong)]/40"
                      }`}
                    >
                      <div className="text-body-sm-strong text-[var(--ink)]">{r.label}</div>
                      <div className="font-mono text-caption-sm text-[var(--charcoal)]">{r.w}×{r.h}</div>
                      <div className="mt-2 text-caption-sm text-[var(--ash)]">{r.hint}</div>
                    </button>
                  );
                })}
              </div>
            </Field>

            {/* Auth */}
            <div>
              <button
                type="button"
                onClick={() => setShowAuth(!showAuth)}
                className="inline-flex items-center gap-2 text-body-sm-strong text-[var(--charcoal)] hover:text-[var(--ink)] transition-colors"
              >
                <Lock className="w-4 h-4" />
                {showAuth ? "Hide authentication" : "This site requires login"}
              </button>
              {showAuth && (
                <div className="mt-4 p-5 rounded-2xl bg-[var(--surface-bone)] border border-[var(--hairline)] space-y-4">
                  <div>
                    <label className="block text-caption-md uppercase tracking-[0.1em] text-[var(--charcoal)] mb-2">Method</label>
                    <select
                      value={authMode}
                      onChange={(e) => setAuthMode(e.target.value as typeof authMode)}
                      className="w-full h-11 rounded-full px-5 bg-[var(--surface-card)] border border-[var(--hairline)] text-body-sm focus:outline-none focus:border-[var(--hairline-strong)]"
                    >
                      <option value="none">No auth — public pages only</option>
                      <option value="cookies">Use cookies array</option>
                      <option value="storageState">Use Playwright storageState</option>
                    </select>
                  </div>
                  {authMode === "cookies" && (
                    <Textarea placeholder='[{"name":"session","value":"abc123","domain":".example.com"}]' value={cookiesJson} onChange={(e) => setCookiesJson(e.target.value)} disabled={loading} rows={4} className="resize-none font-mono text-code-sm" />
                  )}
                  {authMode === "storageState" && (
                    <Textarea placeholder='{"cookies":[...],"origins":[...]}' value={storageStateJson} onChange={(e) => setStorageStateJson(e.target.value)} disabled={loading} rows={6} className="resize-none font-mono text-code-sm" />
                  )}
                  <p className="text-caption-md text-[var(--charcoal)] flex items-center gap-1.5">
                    <Lock className="w-3 h-3" /> Preferred beta path: capture a logged-in browser session, then paste its storageState here. Secrets are validated, redacted from traces, and scoped to the job.
                  </p>
                </div>
              )}
            </div>

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-body-sm text-[var(--error)]">{error}</div>
            )}

            <Button
              onClick={handleGenerate}
              disabled={loading || !url || !description || !canGenerate}
              size="xl"
              className="w-full"
            >
              {loading ? (
                <span className="inline-flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Starting render…
                </span>
              ) : (
                <>Generate cinematic video <ArrowRight className="w-4 h-4 ml-2" /></>
              )}
            </Button>
          </div>

          {/* Right — preview / explainer card */}
          <aside className="lg:sticky lg:top-[80px] space-y-4">
            <div className="rounded-3xl overflow-hidden bg-[var(--surface-dark)] text-white relative">
              <div className="absolute inset-0 hero-mesh opacity-90" />
              <div className="absolute inset-0 grain opacity-15 mix-blend-overlay" />
              <div className="relative p-7">
                <div className="text-caption-md font-mono uppercase tracking-[0.1em] text-white/70 mb-2">Preview</div>
                <div className="font-display text-[36px] leading-[1.0] font-extrabold tracking-tight">
                  Cinematic by default.
                </div>
                <p className="mt-4 text-body-sm text-white/85">
                  Smooth zooms, parallax pans, motion blur, cursor easing — all auto-applied.
                </p>

                <div className="mt-6 rounded-2xl overflow-hidden bg-black/40 ring-1 ring-white/10">
                  <div className="h-7 px-3 flex items-center gap-1.5 bg-black/30 border-b border-white/10">
                    <span className="w-2 h-2 rounded-full bg-[#ff5f57]" />
                    <span className="w-2 h-2 rounded-full bg-[#febc2e]" />
                    <span className="w-2 h-2 rounded-full bg-[#28c840]" />
                  </div>
                  <div className="aspect-video relative" style={{ background: "linear-gradient(135deg,#635bff,#0a2540)" }}>
                    <div className="absolute inset-0 grain opacity-40 mix-blend-overlay" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                      <span className="text-caption-sm font-mono text-white/80 inline-flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#ff6a3d] animate-pulse" /> REC · 00:34
                      </span>
                      <span className="text-caption-sm font-mono text-white/60">{RES_OPTIONS.find((o) => o.key === captureTier)?.w}×{RES_OPTIONS.find((o) => o.key === captureTier)?.h}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--hairline)] p-6">
              <div className="text-caption-md font-mono uppercase tracking-[0.1em] text-[var(--charcoal)] mb-3">What happens next</div>
              <ol className="space-y-3">
                {[
                  "V2 plans a short narrative from your goal",
                  "A bounded browser agent observes, acts, verifies, and records",
                  "Unsupported sites fail clearly without consuming a successful credit",
                  "Remotion renders + applies cinematic polish",
                  "MP4 emailed to you in 2–5 minutes",
                ].map((s, i) => (
                  <li key={s} className="flex gap-3 text-body-sm">
                    <span
                      className="w-6 h-6 rounded-full text-caption-sm font-mono font-semibold flex items-center justify-center shrink-0"
                      style={{ background: "var(--surface-bone)", color: "var(--ink)" }}
                    >
                      {i + 1}
                    </span>
                    <span className="text-[var(--body)]">{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>

        {showUpgrade && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center backdrop-blur-sm px-4 bg-black/60">
            <div className="w-full max-w-md rounded-3xl p-8 text-center bg-[var(--surface-card)] border border-[var(--hairline)]">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4 bg-red-50">
                <AlertTriangle className="w-6 h-6 text-[var(--error)]" />
              </div>
              <h2 className="font-display text-[28px] font-bold mb-2">Out of free videos</h2>
              <p className="text-body-md text-[var(--charcoal)] mb-6">
                You&apos;ve used all your Hobby renders. Upgrade to Pro for 10/month, 4K, no watermark.
              </p>
              <div className="flex flex-col gap-2">
                <a href="/pricing" className="block w-full h-12 leading-[3rem] rounded-full bg-[var(--primary)] text-white font-semibold text-button-md hover:bg-[var(--primary-deep)] transition-colors">
                  See plans →
                </a>
                <button onClick={() => setShowUpgrade(false)} className="block w-full h-12 rounded-full bg-[var(--surface-bone)] text-[var(--ink)] font-semibold text-button-md hover:bg-[var(--canvas)]">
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

function Field({
  label,
  hint,
  icon,
  children,
}: {
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="inline-flex items-center gap-2 text-body-sm-strong text-[var(--ink)]">
          {icon && <span className="text-[var(--charcoal)]">{icon}</span>}
          {label}
        </label>
      </div>
      {children}
      {hint && <p className="mt-2 text-caption-md text-[var(--charcoal)]">{hint}</p>}
    </div>
  );
}
