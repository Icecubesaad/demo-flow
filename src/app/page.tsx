import Link from "next/link";
import {
  Link2,
  MessageSquare,
  Film,
  Play,
  Globe,
  ShoppingBag,
  LayoutDashboard,
  Sparkles,
  Check,
  ChevronDown,
  Zap,
  Shield,
  Mail,
} from "lucide-react";
import { WaitlistForm } from "@/components/waitlist-form";

const howItWorks = [
  {
    title: "Paste URL",
    description: "Enter any public website URL you want to showcase.",
    icon: Link2,
  },
  {
    title: "Describe Flow",
    description: "Tell us what to demonstrate in plain English.",
    icon: MessageSquare,
  },
  {
    title: "Get Video",
    description: "Receive a cinematic demo with zooms, blur, and Mac frame.",
    icon: Film,
  },
];

const useCases = [
  { title: "Marketing Sites", icon: Globe },
  { title: "AI SaaS Demos", icon: Sparkles },
  { title: "E-commerce", icon: ShoppingBag },
  { title: "SaaS Dashboards", icon: LayoutDashboard },
];

const plans = [
  { name: "Free", price: "$0", videos: "3 lifetime" },
  { name: "Starter", price: "$19/mo", videos: "10/mo" },
  { name: "Pro", price: "$49/mo", videos: "50/mo" },
];

const faqs = [
  {
    question: "How long does it take?",
    answer:
      "Most videos are ready in 2–5 minutes depending on the complexity of the flow and site load times.",
  },
  {
    question: "What sites work?",
    answer:
      "Any publicly accessible website works. We use a real browser to navigate, so dynamic JS-heavy apps are fully supported.",
  },
  {
    question: "Can I edit the video?",
    answer:
      "Not yet — the output is a polished MP4. We prioritize high-quality automated rendering so you don't need to edit.",
  },
  {
    question: "What about login-protected sites?",
    answer:
      "You can inject cookies or a Playwright storageState JSON to access authenticated pages safely.",
  },
  {
    question: "What is the refund policy?",
    answer:
      "No refunds for partially-used billing periods, but you can cancel anytime and keep access until the period ends.",
  },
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

const WAITLIST_MODE = process.env.LAUNCH_MODE === "waitlist";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a12] text-white">
      {/* Sticky Nav */}
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0a0a12]/80 backdrop-blur-md">
        <Logo />
        <div className="flex items-center gap-3">
          {!WAITLIST_MODE && (
            <>
              <Link
                href="/pricing"
                className="px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-sm font-medium text-zinc-300 hover:text-white"
              >
                Pricing
              </Link>
              <Link
                href="/login"
                className="px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-sm font-medium text-zinc-300 hover:text-white"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all text-sm font-medium shadow-[0_0_20px_rgba(99,102,241,0.3)]"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <section className="flex flex-col items-center justify-center px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-sans font-medium mb-8 shadow-[0_0_20px_rgba(168,85,247,0.15)]">
          <Zap className="w-3 h-3" /> Cinematic Video Generation Agent
        </div>
        <h1 className="font-heading text-5xl md:text-7xl lg:text-8xl font-extrabold tracking-tight max-w-5xl leading-[1.1]">
          Generate cinematic product demo videos from a{" "}
          <span className="bg-gradient-to-r from-purple-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent">
            URL
          </span>
          .
        </h1>
        <p className="mt-8 font-sans text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed">
          Just paste a link and describe what to show. We&apos;ll handle the rest.
        </p>
        <div className="mt-10 flex gap-4 flex-wrap justify-center w-full">
          {WAITLIST_MODE ? (
            <div className="w-full max-w-md">
              <p className="text-sm text-zinc-400 mb-3">We&apos;re currently in early access. Join the waitlist to get notified.</p>
              <WaitlistForm />
            </div>
          ) : (
            <>
              <Link
                href="/signup"
                className="px-8 py-4 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-lg shadow-[0_0_30px_rgba(99,102,241,0.3)] hover:shadow-[0_0_40px_rgba(99,102,241,0.5)]"
              >
                Get 3 free videos
              </Link>
              <a
                href="#how-it-works"
                className="px-8 py-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all font-heading font-semibold text-lg hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]"
              >
                See how it works
              </a>
            </>
          )}
        </div>
      </section>

      {/* Demo Video Player Mockup */}
      <section className="px-6 pb-16">
        <div className="max-w-5xl mx-auto">
          <div
            className="rounded-3xl p-4 md:p-8"
            style={{
              background:
                "radial-gradient(ellipse at top, rgba(99, 102, 241, 0.15) 0%, rgba(0,0,0,0) 70%)",
            }}
          >
            <div
              className="rounded-2xl overflow-hidden border border-white/10 bg-[#0f0f13] group transition-all duration-700 hover:shadow-[0_40px_100px_rgba(0,0,0,0.8),0_0_80px_rgba(99,102,241,0.2)]"
              style={{
                boxShadow:
                  "0 30px 80px rgba(0,0,0,0.6), 0 0 40px rgba(99,102,241,0.1)",
              }}
            >
              <div className="h-10 bg-white/[0.03] border-b border-white/5 flex items-center px-4 backdrop-blur-xl relative">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#FF5F57] shadow-sm shadow-[#FF5F57]/50" />
                  <div className="w-3 h-3 rounded-full bg-[#FEBC2E] shadow-sm shadow-[#FEBC2E]/50" />
                  <div className="w-3 h-3 rounded-full bg-[#28C840] shadow-sm shadow-[#28C840]/50" />
                </div>
                <span className="mx-auto text-xs font-mono text-zinc-500">
                  cinematic_demo_flow.mp4
                </span>
              </div>
              <div className="aspect-video bg-black relative flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900 via-[#0a0a12] to-[#0a0a12]" />
                <div className="text-center relative z-10">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 text-blue-400 mb-6 shadow-[0_0_40px_rgba(59,130,246,0.3)] border border-white/5">
                    <Play className="w-10 h-10 ml-1" fill="currentColor" />
                  </div>
                  <h3 className="font-heading text-2xl font-bold text-white mb-2">Experience the Magic</h3>
                  <p className="font-sans text-zinc-400 text-sm">
                    Stunning outputs with automated smooth zooms
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="px-6 py-24 border-t border-white/5">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-heading text-4xl md:text-5xl font-extrabold text-center mb-6 tracking-tight">
            How it works
          </h2>
          <p className="font-sans text-center text-lg text-zinc-400 mb-16 max-w-2xl mx-auto leading-relaxed">
            From URL to cinematic demo in three simple steps.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {howItWorks.map((step, i) => (
              <div
                key={step.title}
                className="p-8 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all hover:-translate-y-1 hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)] group text-center"
              >
                <div className="text-4xl mb-6 bg-white/5 w-16 h-16 flex items-center justify-center rounded-xl border border-white/5 group-hover:scale-110 transition-transform mx-auto">
                  <step.icon className="w-7 h-7 text-purple-400" />
                </div>
                <div className="text-xs font-bold text-purple-400 mb-2 uppercase tracking-wider">
                  Step {i + 1}
                </div>
                <h3 className="font-heading text-xl font-bold mb-3">{step.title}</h3>
                <p className="font-sans text-zinc-400 text-base leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="px-6 py-24 border-t border-white/5">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-heading text-4xl md:text-5xl font-extrabold text-center mb-6 tracking-tight">
            Use cases
          </h2>
          <p className="font-sans text-center text-lg text-zinc-400 mb-16 max-w-2xl mx-auto leading-relaxed">
            Perfect for any product that lives on the web.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {useCases.map((uc) => (
              <div
                key={uc.title}
                className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all text-center group"
              >
                <div className="bg-white/5 w-12 h-12 flex items-center justify-center rounded-xl border border-white/5 mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <uc.icon className="w-6 h-6 text-indigo-400" />
                </div>
                <h3 className="font-heading text-sm font-bold">{uc.title}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing teaser */}
      <section className="px-6 py-24 border-t border-white/5 bg-gradient-to-b from-[#0a0a12] to-[#05050A]">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-heading text-4xl md:text-5xl font-extrabold text-center mb-6 tracking-tight">
            Simple pricing
          </h2>
          <p className="font-sans text-center text-lg text-zinc-400 mb-12 max-w-2xl mx-auto leading-relaxed">
            Start free, upgrade when you need more.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className="p-8 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all text-center"
              >
                <h3 className="font-heading text-lg font-bold mb-2">{plan.name}</h3>
                <div className="font-heading text-3xl font-extrabold mb-1">{plan.price}</div>
                <p className="text-sm text-zinc-400 mb-6">{plan.videos}</p>
                <Link
                  href="/pricing"
                  className="inline-flex items-center text-sm font-medium text-purple-400 hover:text-purple-300 transition-colors"
                >
                  View details <ChevronDown className="w-4 h-4 -rotate-90 ml-1" />
                </Link>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link
              href="/pricing"
              className="inline-flex px-8 py-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all font-heading font-semibold text-lg"
            >
              Compare all plans
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 py-24 border-t border-white/5">
        <div className="max-w-3xl mx-auto">
          <h2 className="font-heading text-4xl md:text-5xl font-extrabold text-center mb-12 tracking-tight">
            Frequently asked questions
          </h2>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-xl bg-white/[0.02] border border-white/5 open:border-white/10 transition-all"
              >
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none select-none">
                  <span className="font-medium text-white">{faq.question}</span>
                  <ChevronDown className="w-5 h-5 text-zinc-500 transition-transform group-open:rotate-180 shrink-0 ml-4" />
                </summary>
                <div className="px-5 pb-5 text-zinc-400 leading-relaxed">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-6 py-32 text-center border-t border-white/5 bg-gradient-to-b from-[#05050A] to-[#0a0a14]">
        <h2 className="font-heading text-4xl md:text-5xl font-extrabold mb-6 tracking-tight">
          {WAITLIST_MODE ? "Be the first to try it" : "Ready to try it?"}
        </h2>
        <p className="font-sans text-lg text-zinc-400 mb-10 max-w-lg mx-auto leading-relaxed">
          {WAITLIST_MODE
            ? "We're rolling out access gradually. Join the waitlist to get early access."
            : "Get 3 free videos. No credit card required."}
        </p>
        {WAITLIST_MODE ? (
          <div className="max-w-md mx-auto">
            <WaitlistForm />
          </div>
        ) : (
          <Link
            href="/signup"
            className="inline-flex px-10 py-5 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-lg shadow-[0_0_40px_rgba(99,102,241,0.4)] hover:shadow-[0_0_60px_rgba(99,102,241,0.6)] hover:scale-105 active:scale-95"
          >
            Get started for free →
          </Link>
        )}
      </section>

      {/* Footer */}
      <footer className="px-6 py-12 border-t border-white/5 bg-[#0a0a14]">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <Logo />
          <div className="flex items-center gap-6 text-sm text-zinc-400">
            <Link href="/tos" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <a
              href="mailto:hello@demoflow.app"
              className="hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <Mail className="w-3.5 h-3.5" /> Contact
            </a>
          </div>
          <div className="text-xs text-zinc-600">
            © {new Date().getFullYear()} DemoFlow AI
          </div>
        </div>
      </footer>
    </div>
  );
}
