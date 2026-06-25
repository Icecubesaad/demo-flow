"use client";

import Link from "next/link";
import { useState } from "react";
import { PrimaryNav } from "@/components/primary-nav";
import { Footer } from "@/components/footer";
import {
  ArrowRight, Sparkles, Film, Zap, Globe, Wand2, Lock, Check, Play,
  ChevronDown, Layers, MousePointer2, Code2,
} from "lucide-react";

const showcases = [
  { title: "Stripe pricing tour",   site: "stripe.com/pricing", swatch: "linear-gradient(135deg,#635bff,#0a2540)", duration: "0:42", tag: "SaaS",       tagVariant: "violet"  },
  { title: "Linear feature reveal", site: "linear.app/method",  swatch: "linear-gradient(135deg,#5e6ad2,#26282f)", duration: "1:08", tag: "Workflow",  tagVariant: "blue"    },
  { title: "Vercel deploy flow",    site: "vercel.com",         swatch: "linear-gradient(135deg,#000,#7c3aed)",    duration: "0:55", tag: "Dev tools", tagVariant: "dark"    },
  { title: "Notion AI walkthrough", site: "notion.so/ai",       swatch: "linear-gradient(135deg,#ffd28a,#ec4899)", duration: "1:30", tag: "Productivity", tagVariant: "amber" },
  { title: "Shopify storefront",    site: "shop.example.com",   swatch: "linear-gradient(135deg,#059669,#06b6d4)", duration: "0:48", tag: "E-commerce", tagVariant: "emerald"},
  { title: "Figma file demo",       site: "figma.com/community", swatch: "linear-gradient(135deg,#f24e1e,#a259ff)", duration: "1:12", tag: "Design",     tagVariant: "pink"  },
];

const features = [
  { icon: Wand2,  title: "Plain-English scripting", body: "Describe the demo in a sentence. Our agent plans, navigates, scrolls, and clicks like a human reviewer.",  accent: "var(--accent-violet)"  },
  { icon: Film,   title: "Cinematic motion",        body: "Smooth zooms, parallax pans, motion blur and cursor easing — the look of a $5k Screen Studio cut, on autopilot.", accent: "var(--primary)" },
  { icon: Globe,  title: "Works on any site",       body: "Public marketing pages, JS-heavy SPAs, or authenticated dashboards via cookie / Playwright storage state.", accent: "var(--accent-cyan)" },
  { icon: Zap,    title: "2–5 minute renders",      body: "Background queue with priority lanes for paid tiers. We email you the moment your MP4 is ready to ship.",  accent: "var(--accent-amber)" },
  { icon: Lock,   title: "Secrets stay yours",      body: "Auth payloads are encrypted at rest, used once, and discarded. We never log credentials or session cookies.", accent: "var(--accent-emerald)" },
  { icon: Layers, title: "Up to 4K output",         body: "Pick laptop (1440×900), Full HD, QHD, or UHD. Perfect for landing pages, Twitter/X, or YouTube launches.",   accent: "var(--accent-pink)" },
];

const steps = [
  { n: "01", title: "Paste your URL",   body: "Drop any public link — your landing page, a SaaS dashboard, an e-commerce storefront. Optionally inject auth.",
    code: `demo.run({\n  url: "https://stripe.com/pricing",\n  prompt: "Scroll to the comparison table,\\n    hover the Pro plan, then\\n    click 'Start now'.",\n  resolution: "uhd"\n});` },
  { n: "02", title: "We script the flow", body: "GPT-4-class agent translates your sentence into a deterministic Playwright recipe. Preview before render.",
    code: `// auto-generated plan\n[\n  { type: "scroll",  to: "#pricing" },\n  { type: "hover",   sel: "[data-tier=pro]" },\n  { type: "wait",    ms: 800 },\n  { type: "click",   sel: "[data-cta=start]" }\n];` },
  { n: "03", title: "Render & deliver", body: "Headless capture, Remotion timeline, motion-blur pass, S3 upload, email link. Ready in 2–5 minutes.",
    code: `▸ capture     ✓  90/90 frames\n▸ remotion    ✓  encode 4K@60\n▸ blur-pass   ✓  cinematic\n▸ upload      ✓  s3://demoflow/…\n▸ email       ✓  you@team.io` },
];

const plans = [
  { name: "Hobby",  price: "$0",  period: "forever",  blurb: "Kick the tires with three lifetime renders.",                cta: "Start free", href: "/signup",
    features: ["3 lifetime videos","1440×900 capture","Subtle DemoFlow watermark","Email delivery","Community support"], featured: false },
  { name: "Pro",    price: "$19", period: "/month",   blurb: "For founders shipping launch trailers every week.",          cta: "Get Pro",    href: "/signup?plan=pro",
    features: ["10 videos / month","Up to 4K UHD","No watermark","Priority render queue","Cinematic motion blur","Email + chat support"], featured: true },
  { name: "Studio", price: "$49", period: "/month",   blurb: "Teams producing launch reels at scale.",                     cta: "Get Studio", href: "/signup?plan=studio",
    features: ["50 videos / month","Up to 4K UHD","Custom branding","Team workspace (5 seats)","API access","Dedicated support"], featured: false },
];

const faqs = [
  { q: "How fast is a render?", a: "Most videos finish in two to five minutes. Pro and Studio plans get a priority lane that typically halves wait time during launch peaks." },
  { q: "Will it work on my dashboard behind a login?", a: "Yes — paste a Playwright `storageState.json` or a cookies array on the New Video screen. Credentials are encrypted at rest, used once, and never logged." },
  { q: "Can I edit the timeline after?", a: "Not yet. The output is a polished MP4. Most users find the auto-direction good enough that no edit is needed; an in-app trimmer is on the roadmap." },
  { q: "Which sites are supported?", a: "Anything that loads in Chromium — marketing pages, SPAs, Next.js, React, Vue, Angular, Webflow, Framer, Shopify, etc." },
  { q: "What about commercial use?", a: "Every video you generate is yours. Pro and Studio plans drop the watermark; Studio also unlocks custom branding and API access." },
];

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <PrimaryNav />
      <Hero />
      <LogoStrip />
      <Features />
      <HowItWorks />
      <Showcase />
      <Pricing />
      <FAQ />
      <FinalCTA />
      <Footer />
    </div>
  );
}

function Eyebrow({ children, tone = "light" }: { children: React.ReactNode; tone?: "light" | "dark" }) {
  return (
    <span
      className="inline-flex items-center gap-2 h-6 px-3 rounded-full text-caption-md font-mono uppercase tracking-[0.1em]"
      style={{
        backgroundColor: tone === "dark" ? "rgb(255 255 255 / 0.08)" : "var(--surface-bone)",
        color: tone === "dark" ? "var(--on-dark-mute)" : "var(--charcoal)",
      }}
    >
      <Sparkles className="w-3 h-3" />
      {children}
    </span>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="hero-mesh absolute inset-0" aria-hidden />
      <div className="absolute inset-0 grain opacity-20 mix-blend-overlay pointer-events-none" aria-hidden />

      <div className="relative max-w-[1280px] mx-auto px-6 pt-16 pb-32 lg:pt-24 lg:pb-44">
        <div className="inline-flex items-center gap-2 h-8 px-3 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-caption-md text-white">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          New — auto-direct cinematic motion in v2
          <ArrowRight className="w-3.5 h-3.5" />
        </div>

        <h1 className="mt-8 text-display-xxl text-white max-w-[14ch]">
          Demos that<br />
          <span className="italic font-light tracking-tight">look directed.</span>
        </h1>

        <p className="mt-8 max-w-xl text-body-lg text-white/90">
          DemoFlow turns a URL and a sentence into a Screen-Studio-grade product
          video. No screen recording. No editing. No designer. Just cinema.
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link href="/signup" className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-white text-[var(--ink)] text-button-md font-semibold hover:bg-white/90 transition-colors shadow-[0_10px_30px_rgb(0_0_0/0.25)]">
            Generate 3 free videos<ArrowRight className="w-4 h-4 ml-2" />
          </Link>
          <Link href="#how-it-works" className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-black/30 backdrop-blur-md text-white text-button-md font-semibold border border-white/20 hover:bg-black/40 transition-colors">
            <Play className="w-4 h-4 mr-2" />Watch the 60-sec demo
          </Link>
        </div>

        <div className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-caption-md text-white/80">
          <span className="inline-flex items-center gap-2"><Check className="w-3.5 h-3.5" /> No credit card</span>
          <span className="inline-flex items-center gap-2"><Check className="w-3.5 h-3.5" /> 4K output</span>
          <span className="inline-flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Ready in minutes</span>
        </div>

        <div className="mt-16 lg:mt-20"><BrowserPreview /></div>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-24 pointer-events-none" style={{ background: "linear-gradient(to bottom, transparent, var(--canvas))" }} aria-hidden />
    </section>
  );
}

function BrowserPreview() {
  return (
    <div className="relative mx-auto max-w-5xl">
      <div className="absolute -inset-8 rounded-[40px] opacity-50 blur-3xl" style={{ background: "radial-gradient(50% 50% at 50% 50%, rgb(255 255 255 / 0.3), transparent)" }} aria-hidden />
      <div className="relative rounded-2xl overflow-hidden bg-[var(--surface-dark)] shadow-[0_30px_80px_rgb(0_0_0/0.45)] ring-1 ring-white/10">
        <div className="h-11 px-4 flex items-center gap-3 border-b border-white/10 bg-black/40">
          <div className="flex gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
            <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
            <span className="w-3 h-3 rounded-full bg-[#28c840]" />
          </div>
          <div className="flex-1 mx-4 h-7 px-3 rounded-full bg-white/5 border border-white/10 flex items-center gap-2 text-code-sm text-white/70">
            <Lock className="w-3 h-3" />demoflow.app/preview/stripe-pricing
          </div>
          <span className="text-code-sm text-white/50 hidden md:inline">⌘ K</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] min-h-[360px]">
          <div className="p-5 border-b md:border-b-0 md:border-r border-white/10 bg-black/30 space-y-4">
            <div>
              <div className="text-caption-sm uppercase tracking-[0.1em] text-white/50 mb-2">URL</div>
              <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-code-md text-white/90">https://stripe.com/pricing</div>
            </div>
            <div>
              <div className="text-caption-sm uppercase tracking-[0.1em] text-white/50 mb-2">Prompt</div>
              <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-code-md text-white/90 leading-relaxed">
                Scroll to pricing, hover the Pro tier, then click <span className="text-[#ff9a7a]">Start now</span>.
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                <div className="text-caption-sm text-white/50">Resolution</div>
                <div className="text-body-sm-strong text-white">4K UHD</div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                <div className="text-caption-sm text-white/50">Length</div>
                <div className="text-body-sm-strong text-white">~42s</div>
              </div>
            </div>
            <button className="w-full h-11 rounded-full font-semibold text-button-md text-white" style={{ background: "linear-gradient(90deg,#ea2804 0%,#ec4899 60%,#f59e0b 100%)" }}>
              Generate video
            </button>
          </div>
          <div className="relative bg-gradient-to-br from-[#1a1a1f] to-black overflow-hidden min-h-[300px]">
            <div className="absolute inset-6 rounded-xl shadow-[0_20px_60px_rgb(0_0_0/0.5)]" style={{ background: "linear-gradient(135deg,#635bff 0%,#0a2540 60%,#000 100%)" }} />
            <div className="absolute inset-6 rounded-xl flex flex-col p-6">
              <div className="flex items-center gap-2 text-white/80">
                <span className="w-2 h-2 rounded-full bg-[#ff6a3d] animate-pulse" />
                <span className="text-caption-sm font-mono">REC · 00:34 / 00:42</span>
              </div>
              <div className="mt-auto">
                <div className="text-white/60 text-caption-md">Stripe / Pricing</div>
                <div className="font-display text-white text-[28px] leading-[1.05] font-bold tracking-tight max-w-[14ch]">Start with the plan that fits.</div>
              </div>
              <MousePointer2 className="absolute right-16 bottom-20 w-6 h-6 text-white drop-shadow-[0_4px_10px_rgb(0_0_0/0.6)]" strokeWidth={2.5} />
            </div>
            <div className="absolute inset-x-6 bottom-3 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: "78%", background: "linear-gradient(90deg,#ea2804,#ec4899,#f59e0b)" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LogoStrip() {
  const wordmarks = ["stripe","linear","vercel","notion","figma","shopify","framer","webflow","supabase","anthropic","openai","cursor"];
  const items = [...wordmarks, ...wordmarks];
  return (
    <section className="border-y border-[var(--hairline)] bg-[var(--surface-bone)] overflow-hidden">
      <div className="max-w-[1280px] mx-auto px-6 py-6 flex items-center gap-8">
        <div className="hidden md:block shrink-0 text-caption-md text-[var(--charcoal)] max-w-[160px] leading-snug">
          Trusted by builders shipping launches at
        </div>
        <div className="relative flex-1 overflow-hidden">
          <div className="marquee flex gap-12 w-max">
            {items.map((w, i) => (
              <span key={i} className="font-display text-[28px] font-bold text-[var(--ash)] tracking-tight whitespace-nowrap">{w}</span>
            ))}
          </div>
          <div className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[var(--surface-bone)] to-transparent" />
          <div className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[var(--surface-bone)] to-transparent" />
        </div>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="px-6 py-24 lg:py-32">
      <div className="max-w-[1280px] mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-end mb-16">
          <div>
            <Eyebrow>What&apos;s inside</Eyebrow>
            <h2 className="mt-4 text-display-xl">
              Everything you&apos;d ask<br />
              <span style={{ color: "var(--primary)" }}>a film crew</span> for —<br />
              minus the crew.
            </h2>
          </div>
          <p className="text-body-lg text-[var(--body)] max-w-md lg:justify-self-end">
            Six opinionated pieces, one quiet pipeline. Each feature lives in service of one outcome: a polished MP4 you&apos;d actually post.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f) => (
            <div key={f.title} className="group relative rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] p-7 hover:-translate-y-0.5 transition-all duration-300 hover:shadow-[0_20px_40px_rgb(0_0_0/0.06)]">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5 text-white" style={{ backgroundColor: f.accent }}>
                <f.icon className="w-5 h-5" strokeWidth={2.5} />
              </div>
              <h3 className="text-heading-sm mb-2">{f.title}</h3>
              <p className="text-body-md text-[var(--charcoal)]">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-[var(--surface-dark)] text-[var(--on-dark)]">
      <div className="max-w-[1280px] mx-auto px-6 py-24 lg:py-32">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-end mb-16">
          <div>
            <Eyebrow tone="dark">How it works</Eyebrow>
            <h2 className="mt-4 text-display-xl text-white">
              Three steps. <br />
              <span style={{ background: "linear-gradient(90deg,#ff6a3d,#ec4899,#f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Zero edits.</span>
            </h2>
          </div>
          <p className="text-body-lg text-white/75 max-w-md lg:justify-self-end">
            From a one-liner to a finished cinematic MP4. Sit back while our agent runs Chromium, scripts the flow, and renders the timeline.
          </p>
        </div>
        <div className="space-y-16 lg:space-y-24">
          {steps.map((s, i) => (
            <div key={s.n} className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
              <div className={i % 2 === 1 ? "lg:order-2" : ""}>
                <div className="font-mono text-code-sm text-white/50 mb-3 tracking-widest">STEP {s.n}</div>
                <h3 className="font-display text-[40px] leading-[1.0] font-bold tracking-tight text-white mb-4">{s.title}</h3>
                <p className="text-body-lg text-white/75 max-w-md">{s.body}</p>
              </div>
              <div className={i % 2 === 1 ? "lg:order-1" : ""}>
                <div className="rounded-2xl bg-black/60 border border-white/10 overflow-hidden shadow-[0_20px_60px_rgb(0_0_0/0.4)]">
                  <div className="flex items-center gap-2 px-4 h-9 border-b border-white/10 bg-black/40">
                    <Code2 className="w-3.5 h-3.5 text-white/50" />
                    <span className="text-code-sm text-white/60">demoflow.ts</span>
                  </div>
                  <pre className="px-6 py-5 overflow-x-auto font-mono text-code-md text-white/90 leading-[1.7]"><code>{s.code}</code></pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Showcase() {
  return (
    <section id="showcase" className="px-6 py-24 lg:py-32">
      <div className="max-w-[1280px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12">
          <div>
            <Eyebrow>Showcase</Eyebrow>
            <h2 className="mt-4 text-display-xl">Built for every <span className="italic font-light">surface</span>.</h2>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto -mx-2 px-2">
            {["All","SaaS","Marketing","E-commerce","Dashboards","AI"].map((t, i) => (
              <button key={t} className={`shrink-0 h-9 px-4 rounded-full text-button-sm border transition-colors ${i === 0 ? "bg-[var(--surface-dark)] text-white border-transparent" : "bg-[var(--surface-card)] text-[var(--ink)] border-[var(--hairline)] hover:bg-[var(--surface-bone)]"}`}>{t}</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {showcases.map((s) => <ShowcaseCard key={s.title} {...s} />)}
        </div>
      </div>
    </section>
  );
}

function ShowcaseCard({ title, site, swatch, duration, tag, tagVariant }: { title: string; site: string; swatch: string; duration: string; tag: string; tagVariant: string }) {
  const variantStyles: Record<string, string> = {
    violet: "bg-white/95 text-[#6d28d9]",
    blue:   "bg-white/95 text-[#1d4ed8]",
    dark:   "bg-black/85 text-white",
    amber:  "bg-white/95 text-[#b45309]",
    emerald:"bg-white/95 text-[#065f46]",
    pink:   "bg-white/95 text-[#9d174d]",
  };
  return (
    <div className="group rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] overflow-hidden hover:shadow-[0_20px_40px_rgb(0_0_0/0.08)] transition-all duration-300">
      <div className="relative aspect-[4/3] overflow-hidden" style={{ background: swatch }}>
        <div className="absolute inset-0 grain opacity-30 mix-blend-overlay" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-white/95 text-[var(--ink)] flex items-center justify-center shadow-[0_10px_30px_rgb(0_0_0/0.3)] group-hover:scale-110 transition-transform">
            <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
          </div>
        </div>
        <div className="absolute top-3 left-3">
          <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-caption-sm font-semibold backdrop-blur-md ${variantStyles[tagVariant] ?? variantStyles.dark}`}>{tag}</span>
        </div>
        <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-black/60 text-white text-caption-sm font-mono">{duration}</div>
      </div>
      <div className="p-5">
        <div className="text-heading-sm mb-1">{title}</div>
        <div className="text-caption-md text-[var(--charcoal)] font-mono truncate flex items-center gap-1.5">
          <Globe className="w-3 h-3 shrink-0" /> {site}
        </div>
      </div>
    </div>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="px-6 py-24 lg:py-32 bg-[var(--surface-bone)]">
      <div className="max-w-[1280px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="mt-4 text-display-xl">Free to try. <br className="md:hidden" /><span style={{ color: "var(--primary)" }}>Cinematic to keep.</span></h2>
          <p className="mt-6 text-body-lg text-[var(--body)]">Start with three free renders. Upgrade when you want 4K, no watermarks, and a priority lane.</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
          {plans.map((p) => <PricingCard key={p.name} plan={p} />)}
        </div>
        <div className="mt-12 text-center text-body-md text-[var(--charcoal)]">
          Need 200+ videos / month, SSO, or a custom SLA?{" "}
          <a href="mailto:hello@demoflow.app" className="text-[var(--link)] underline underline-offset-4 hover:text-[var(--primary-deep)]">Talk to sales</a>.
        </div>
      </div>
    </section>
  );
}

function PricingCard({ plan }: { plan: (typeof plans)[number] }) {
  if (plan.featured) {
    return (
      <div className="relative rounded-3xl p-8 text-white overflow-hidden bg-[var(--surface-dark)] shadow-[0_30px_60px_rgb(0_0_0/0.2)]">
        <div className="absolute inset-0 colorful-mesh opacity-50" aria-hidden />
        <div className="relative">
          <div className="flex items-center justify-between mb-6">
            <div className="font-display text-[48px] leading-none font-extrabold tracking-tight">{plan.name}</div>
            <span className="inline-flex items-center h-7 px-3 rounded-full text-caption-md font-semibold" style={{ background: "var(--primary)", color: "white" }}>Most popular</span>
          </div>
          <p className="text-body-md text-white/75 mb-6 max-w-xs">{plan.blurb}</p>
          <div className="flex items-baseline gap-1 mb-7">
            <span className="font-display text-[56px] leading-none font-extrabold tracking-tight">{plan.price}</span>
            <span className="text-body-md text-white/70">{plan.period}</span>
          </div>
          <Link href={plan.href} className="block text-center w-full h-12 leading-[3rem] rounded-full bg-white text-[var(--ink)] font-semibold text-button-md hover:bg-white/90 transition-colors">{plan.cta} →</Link>
          <ul className="mt-7 space-y-3">
            {plan.features.map((f) => (
              <li key={f} className="flex gap-2.5 text-body-sm text-white/90">
                <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#ff9a7a" }} /><span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-3xl p-8 bg-[var(--surface-card)] border border-[var(--hairline)]">
      <div className="font-display text-[48px] leading-none font-extrabold tracking-tight mb-6">{plan.name}</div>
      <p className="text-body-md text-[var(--charcoal)] mb-6 max-w-xs">{plan.blurb}</p>
      <div className="flex items-baseline gap-1 mb-7">
        <span className="font-display text-[56px] leading-none font-extrabold tracking-tight">{plan.price}</span>
        <span className="text-body-md text-[var(--charcoal)]">{plan.period}</span>
      </div>
      <Link href={plan.href} className="block text-center w-full h-12 leading-[3rem] rounded-full bg-[var(--surface-card)] border border-[var(--hairline-strong)] text-[var(--ink)] font-semibold text-button-md hover:bg-[var(--surface-bone)] transition-colors">{plan.cta}</Link>
      <ul className="mt-7 space-y-3">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2.5 text-body-sm text-[var(--body)]">
            <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--success)" }} /><span>{f}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="px-6 py-24 lg:py-32">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-4 text-display-lg">Quick answers.</h2>
        </div>
        <div className="space-y-3">
          {faqs.map((f, i) => (
            <button key={f.q} onClick={() => setOpen(open === i ? null : i)} className="w-full text-left rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] p-6 hover:border-[var(--hairline-strong)]/40 transition-colors">
              <div className="flex items-center justify-between gap-4">
                <span className="text-heading-sm">{f.q}</span>
                <ChevronDown className={`w-5 h-5 text-[var(--charcoal)] shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`} />
              </div>
              {open === i && <p className="mt-3 text-body-md text-[var(--charcoal)] leading-relaxed">{f.a}</p>}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="px-6 pb-24">
      <div className="max-w-[1280px] mx-auto">
        <div className="relative rounded-[32px] overflow-hidden p-10 md:p-16 lg:p-20 bg-[var(--primary)] text-white">
          <div className="absolute inset-0 colorful-mesh opacity-50" aria-hidden />
          <div className="absolute inset-0 grain opacity-20 mix-blend-overlay" aria-hidden />
          <div className="relative grid lg:grid-cols-[1fr_auto] gap-10 items-end">
            <div>
              <h2 className="text-display-xl text-white max-w-[18ch]">Ship a launch trailer<br /> by lunch.</h2>
              <p className="mt-6 text-body-lg text-white/85 max-w-lg">Three free renders. No card. Two minutes from URL to MP4.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-white text-[var(--ink)] text-button-md font-semibold hover:bg-white/90 transition-colors">Start free<ArrowRight className="w-4 h-4 ml-2" /></Link>
              <Link href="/pricing" className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-black/30 text-white text-button-md font-semibold border border-white/30 hover:bg-black/40 transition-colors">See pricing</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
