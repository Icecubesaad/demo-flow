import Link from "next/link";
import { Check, X } from "lucide-react";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    videos: "3 lifetime",
    videoLength: "Up to 90s",
    quality: "HD 1080p",
    watermark: "Subtle DemoFlow watermark",
    emailDelivery: true,
    apiAccess: false,
    priorityQueue: false,
    support: "Community",
    cta: "Sign up",
    ctaHref: "/signup",
    featured: false,
  },
  {
    name: "Starter",
    price: "$19",
    period: "/mo",
    videos: "10 per month",
    videoLength: "Up to 90s",
    quality: "HD 1080p",
    watermark: "None",
    emailDelivery: true,
    apiAccess: false,
    priorityQueue: false,
    support: "Email",
    cta: "Subscribe",
    ctaHref: "/signup?next=/pricing",
    featured: true,
  },
  {
    name: "Pro",
    price: "$49",
    period: "/mo",
    videos: "50 per month",
    videoLength: "Up to 90s",
    quality: "HD 1080p",
    watermark: "None",
    emailDelivery: true,
    apiAccess: true,
    priorityQueue: true,
    support: "Priority",
    cta: "Subscribe",
    ctaHref: "/signup?next=/pricing",
    featured: false,
  },
];

const rows = [
  { label: "Videos", key: "videos" },
  { label: "Video length", key: "videoLength" },
  { label: "Quality", key: "quality" },
  { label: "Watermark", key: "watermark" },
  { label: "Email delivery", key: "emailDelivery", type: "boolean" },
  { label: "API access", key: "apiAccess", type: "boolean" },
  { label: "Priority queue", key: "priorityQueue", type: "boolean" },
  { label: "Support", key: "support" },
];

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 group">
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 via-indigo-500 to-blue-500 flex items-center justify-center font-heading font-bold text-sm shadow-[0_0_15px_rgba(99,102,241,0.5)] group-hover:shadow-[0_0_25px_rgba(99,102,241,0.7)] transition-all">
        DF
      </div>
      <span className="font-heading font-semibold text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/80">
        DemoFlow AI
      </span>
    </Link>
  );
}

export const metadata = {
  title: "Pricing — DemoFlow AI",
  description: "Simple pricing for cinematic demo video generation. Start free, upgrade when you need more.",
};

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a12] text-white">
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0a0a12]/80 backdrop-blur-md">
        <Logo />
        <div className="flex items-center gap-3">
          <Link href="/login" className="px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-sm font-medium text-zinc-300 hover:text-white">
            Login
          </Link>
          <Link href="/signup" className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all text-sm font-medium shadow-[0_0_20px_rgba(99,102,241,0.3)]">
            Get started
          </Link>
        </div>
      </nav>

      <main className="flex-1 px-6 py-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="font-heading text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
              Simple pricing
            </h1>
            <p className="font-sans text-lg text-zinc-400 max-w-xl mx-auto leading-relaxed">
              Start free, upgrade when you need more videos. No hidden fees.
            </p>
          </div>

          {/* Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl border p-8 flex flex-col transition-all ${
                  plan.featured
                    ? "bg-white/[0.04] border-purple-500/30 shadow-[0_0_40px_rgba(99,102,241,0.15)]"
                    : "bg-white/[0.02] border-white/5 hover:border-white/10"
                }`}
              >
                {plan.featured && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-xs font-bold shadow-lg">
                    Most Popular
                  </div>
                )}
                <h3 className="font-heading text-xl font-bold mb-2">{plan.name}</h3>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="font-heading text-4xl font-extrabold">{plan.price}</span>
                  <span className="text-zinc-400 text-sm">{plan.period}</span>
                </div>
                <div className="space-y-3 mb-8 flex-1">
                  {rows.map((row) => {
                    const value = (plan as Record<string, unknown>)[row.key];
                    return (
                      <div key={row.key} className="flex items-center justify-between text-sm">
                        <span className="text-zinc-400">{row.label}</span>
                        {row.type === "boolean" ? (
                          value ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <X className="w-4 h-4 text-zinc-600" />
                          )
                        ) : (
                          <span className="text-white font-medium">{String(value)}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <Link
                  href={plan.ctaHref}
                  className={`block text-center py-3 rounded-xl font-heading font-bold transition-all ${
                    plan.featured
                      ? "bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 shadow-[0_0_20px_rgba(99,102,241,0.3)]"
                      : "bg-white/5 hover:bg-white/10 border border-white/10"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          <div className="text-center text-sm text-zinc-500">
            Questions?{" "}
            <a href="mailto:hello@demoflow.app" className="text-purple-400 hover:text-purple-300 transition-colors">
              Contact us
            </a>
          </div>
        </div>
      </main>

      <footer className="px-6 py-8 border-t border-white/5 text-center text-sm text-zinc-500 bg-[#0a0a14]">
        <Link href="/" className="hover:text-white transition-colors">← Back to home</Link>
      </footer>
    </div>
  );
}
