"use client";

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
      <div className="w-8 h-8 rounded-md flex items-center justify-center text-body-sm-strong transition-all bg-[#121212] border border-[#242728] text-white">
        DF
      </div>
      <span className="text-body-sm-strong text-white">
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
    <div className="min-h-screen flex flex-col bg-[#07080a] text-white">
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 h-14 backdrop-blur-md border-b border-[#242728] bg-[rgba(7,8,10,0.8)]">
        <Logo />
        <div className="flex items-center gap-3">
          <Link 
            href="/login" 
            className="px-3 py-2 rounded-md text-body-sm-strong text-[#9c9c9d] hover:text-white transition-colors"
          >
            Login
          </Link>
          <Link 
            href="/signup" 
            className="h-9 px-4 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors inline-flex items-center justify-center"
          >
            Get started
          </Link>
        </div>
      </nav>

      <main className="flex-1 px-6 py-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-[56px] leading-[1.17] font-medium text-[#f4f4f6] mb-4">
              Simple pricing
            </h1>
            <p className="text-body-lg max-w-xl mx-auto text-[#cdcdcd]">
              Start free, upgrade when you need more videos. No hidden fees.
            </p>
          </div>

          {/* Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-16">
            {plans.map((plan, idx) => (
              <div
                key={plan.name}
                className="relative rounded-lg p-6 flex flex-col transition-all border border-[#242728]"
                style={{
                  backgroundColor: idx === 1 ? '#101111' : '#0d0d0d'
                }}
              >
                {plan.featured && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-caption-sm font-medium bg-[rgba(87,193,255,0.15)] text-[#57c1ff]">
                    Most Popular
                  </div>
                )}
                <h3 className="text-heading-sm text-[#f4f4f6] mb-2">{plan.name}</h3>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-heading-xl text-white">{plan.price}</span>
                  <span className="text-body-sm text-[#9c9c9d]">{plan.period}</span>
                </div>
                <div className="space-y-3 mb-8 flex-1">
                  {rows.map((row) => {
                    const value = (plan as Record<string, unknown>)[row.key];
                    return (
                      <div key={row.key} className="flex items-center justify-between text-body-sm">
                        <span className="text-[#cdcdcd]">{row.label}</span>
                        {row.type === "boolean" ? (
                          value ? (
                            <Check className="w-4 h-4 text-[#59d499]" />
                          ) : (
                            <X className="w-4 h-4 text-[#6a6b6c]" />
                          )
                        ) : (
                          <span className="text-body-sm-strong text-white">{String(value)}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <Link
                  href={plan.ctaHref}
                  className="block text-center py-3 rounded-md text-button-md transition-all"
                  style={{
                    backgroundColor: idx === 1 ? '#ffffff' : '#101111',
                    color: idx === 1 ? '#000000' : '#ffffff',
                    border: idx === 1 ? 'none' : '1px solid #242728'
                  }}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          <div className="text-center text-body-sm text-[#9c9c9d]">
            Questions?{" "}
            <a 
              href="mailto:hello@demoflow.app" 
              className="text-white hover:text-[#cdcdcd] transition-colors"
            >
              Contact us
            </a>
          </div>
        </div>
      </main>

      <footer className="px-6 py-8 text-center text-body-sm border-t border-[#242728] text-[#9c9c9d]">
        <Link 
          href="/" 
          className="hover:text-white transition-colors"
        >
          ← Back to home
        </Link>
      </footer>
    </div>
  );
}
