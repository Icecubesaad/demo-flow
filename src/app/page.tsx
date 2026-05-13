"use client";

import Link from "next/link";
import { CommandPaletteMockup } from "@/components/command-palette-mockup";
import { WaitlistForm } from "@/components/waitlist-form";
import {
  Link2,
  MessageSquare,
  Film,
  Zap,
  Check,
  ArrowRight,
  Users,
  Sparkles,
  Globe,
  ShoppingBag,
  LayoutDashboard,
  TrendingUp,
  Mail,
} from "lucide-react";

const WAITLIST_MODE = process.env.LAUNCH_MODE === "waitlist";

const stats = [
  { label: "All AI-powered", value: "200+", subtitle: "Automated browser actions with AI scripting" },
  { label: "1200+ extensions", value: "1200+", subtitle: "Integrate with your favorite tools" },
];

const features = [
  {
    title: "AI-powered scripting",
    description: "Describe what you want to show in plain English. Our AI generates the perfect demo script automatically.",
    icon: Sparkles,
  },
  {
    title: "Cinematic motion blur",
    description: "Professional motion blur and smooth zooms applied automatically. No video editing required.",
    icon: Film,
  },
  {
    title: "Works everywhere",
    description: "Any public website works. Dynamic JS apps, SPAs, marketing sites — we handle it all.",
    icon: Globe,
  },
  {
    title: "Lightning fast",
    description: "Most videos ready in 2-5 minutes. Priority rendering for Pro users.",
    icon: Zap,
  },
];

const extensions = [
  { 
    name: "Hacker News", 
    description: "Browse and search Hacker News stories",
    icon: "📰",
    color: "#ff6600",
    author: "Thomas Paul Mann"
  },
  { 
    name: "Spotify", 
    description: "Control Spotify playback and search",
    icon: "🎵",
    color: "#1DB954",
    author: "Matteo Gauthier"
  },
  { 
    name: "Figma", 
    description: "Search and open Figma files",
    icon: "🎨",
    color: "#F24E1E",
    author: "Jag Talon"
  },
  { 
    name: "Linear", 
    description: "Create and search Linear issues",
    icon: "📋",
    color: "#5E6AD2",
    author: "Jono Hewitt"
  },
  { 
    name: "Notion", 
    description: "Search Notion pages and databases",
    icon: "📝",
    color: "#000000",
    author: "Notion"
  },
  { 
    name: "GitHub", 
    description: "Search repositories and issues",
    icon: "💻",
    color: "#24292e",
    author: "Raycast"
  },
];

const plans = [
  { 
    name: "Free", 
    price: "$0", 
    period: "forever",
    videos: "3 videos",
    features: [
      "3 lifetime videos",
      "1440×900 resolution",
      "Basic motion blur",
      "Community support",
      "Public video links"
    ]
  },
  { 
    name: "Pro", 
    price: "$19", 
    period: "per month",
    videos: "10 videos/mo",
    features: [
      "10 videos per month",
      "Up to 4K resolution",
      "Advanced motion blur",
      "Priority rendering",
      "Email support",
      "Custom branding",
      "Private video links"
    ],
    featured: true
  },
  { 
    name: "Business", 
    price: "$49", 
    period: "per month",
    videos: "50 videos/mo",
    features: [
      "50 videos per month",
      "Up to 4K resolution",
      "Advanced motion blur",
      "Priority rendering",
      "Dedicated support",
      "Custom branding",
      "Team collaboration",
      "API access"
    ]
  },
];

const comparisonFeatures = [
  { name: "Videos per month", free: "3 lifetime", pro: "10", business: "50" },
  { name: "Max resolution", free: "1440×900", pro: "4K", business: "4K" },
  { name: "Motion blur", free: "Basic", pro: "Advanced", business: "Advanced" },
  { name: "Rendering priority", free: "Standard", pro: "High", business: "Highest" },
  { name: "Support", free: "Community", pro: "Email", business: "Dedicated" },
  { name: "Custom branding", free: "—", pro: "✓", business: "✓" },
  { name: "Team collaboration", free: "—", pro: "—", business: "✓" },
  { name: "API access", free: "—", pro: "—", business: "✓" },
];

const footerLinks = {
  Product: [
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "/pricing" },
    { label: "Changelog", href: "#" },
    { label: "Roadmap", href: "#" },
  ],
  "Use Cases": [
    { label: "Marketing Sites", href: "#" },
    { label: "SaaS Demos", href: "#" },
    { label: "E-commerce", href: "#" },
    { label: "Dashboards", href: "#" },
  ],
  Company: [
    { label: "About", href: "#" },
    { label: "Blog", href: "#" },
    { label: "Careers", href: "#" },
    { label: "Contact", href: "mailto:hello@demoflow.app" },
  ],
  Legal: [
    { label: "Terms of Service", href: "/tos" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Security", href: "#" },
  ],
};

export default function Home() {
  return (
    <div className="min-h-screen bg-[#07080a] text-white">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 h-14 border-b border-[#242728] bg-[rgba(7,8,10,0.8)] backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto px-6 h-full flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-[#121212] border border-[#242728] flex items-center justify-center text-body-sm-strong">
              DF
            </div>
            <span className="text-body-sm-strong">DemoFlow AI</span>
          </Link>
          
          <div className="hidden md:flex items-center gap-6 text-body-sm-strong text-[#9c9c9d]">
            <Link href="#features" className="hover:text-white transition-colors">Features</Link>
            <Link href="#extensions" className="hover:text-white transition-colors">Examples</Link>
            <Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link>
            <Link href="#faq" className="hover:text-white transition-colors">FAQ</Link>
          </div>
          
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-body-sm-strong text-[#9c9c9d] hover:text-white transition-colors">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center h-9 px-4 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors"
            >
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative px-6 pt-20 pb-12 overflow-hidden">
        <div 
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            background: "linear-gradient(135deg, #ff5757 0%, #a1131a 100%)",
            clipPath: "polygon(0 0, 100% 0, 100% 25%, 0 45%)",
          }}
        />
        
        <div className="relative max-w-[1240px] mx-auto">
          <div className="max-w-3xl mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-caption-sm mb-6 bg-[rgba(87,193,255,0.15)] border border-[rgba(255,255,255,0.08)]">
              <Zap className="w-3.5 h-3.5 text-[#57c1ff]" />
              <span className="text-[#57c1ff]">AI-Powered Video Generation</span>
            </div>
            
            <h1 className="text-[72px] leading-[1.1] font-semibold mb-6 text-[#f4f4f6] tracking-tight">
              Your shortcut to everything.
            </h1>
            
            <p className="text-[20px] leading-[1.6] text-[#cdcdcd] mb-8 max-w-2xl">
              Generate polished product demo videos from any URL. Describe what to show in plain English — we handle the rest.
            </p>
            
            <div className="flex gap-3 flex-wrap">
              {WAITLIST_MODE ? (
                <div className="w-full max-w-md">
                  <WaitlistForm />
                </div>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center h-10 px-6 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors"
                  >
                    Get 3 free videos
                  </Link>
                  <Link
                    href="#features"
                    className="inline-flex items-center justify-center h-10 px-6 rounded-md text-button-md bg-[#101111] text-white hover:bg-[#121212] transition-colors border border-[#242728]"
                  >
                    See how it works
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="mt-16">
            <CommandPaletteMockup />
          </div>
        </div>
      </section>

      {/* Built for the perfect tools */}
      <section id="features" className="px-6 py-24 border-t border-[#242728]">
        <div className="max-w-[1240px] mx-auto">
          <div className="mb-16">
            <p className="text-caption-sm uppercase tracking-wider text-[#9c9c9d] mb-4">CORE FEATURES</p>
            <h2 className="text-[56px] leading-[1.1] font-medium text-[#f4f4f6] mb-6 max-w-2xl">
              Built for the perfect tools.
            </h2>
            <p className="text-body-lg text-[#cdcdcd] max-w-2xl">
              Raycast is a blazingly fast, totally extendable launcher. It lets you complete tasks, calculate, share common links, and much more.
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
            {stats.map((stat) => (
              <div key={stat.label} className="p-8 rounded-lg bg-[#0d0d0d] border border-[#242728]">
                <div className="text-[48px] leading-[1.1] font-semibold text-white mb-2">{stat.value}</div>
                <div className="text-heading-sm text-[#f4f4f6] mb-2">{stat.label}</div>
                <p className="text-body-sm text-[#9c9c9d]">{stat.subtitle}</p>
              </div>
            ))}
          </div>

          {/* Features grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="p-6 rounded-lg bg-[#0d0d0d] border border-[#242728] hover:bg-[#101111] transition-colors"
              >
                <div className="w-12 h-12 flex items-center justify-center rounded-md bg-[#121212] border border-[#242728] mb-4">
                  <feature.icon className="w-6 h-6 text-[#57c1ff]" />
                </div>
                <h3 className="text-heading-sm text-[#f4f4f6] mb-2">{feature.title}</h3>
                <p className="text-body-sm text-[#cdcdcd]">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Explore extensions */}
      <section id="extensions" className="px-6 py-24 border-t border-[#242728]">
        <div className="max-w-[1240px] mx-auto">
          <div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-[48px] leading-[1.1] font-medium text-[#f4f4f6] mb-2">
                Explore extensions.
              </h2>
              <p className="text-body-lg text-[#cdcdcd]">
                See what's possible with DemoFlow
              </p>
            </div>
            <div className="hidden md:flex items-center gap-2 text-body-sm text-[#9c9c9d]">
              <button className="px-3 py-1.5 rounded-full bg-[#101111] text-white">Featured</button>
              <button className="px-3 py-1.5 rounded-full hover:bg-[#101111] transition-colors">Popular</button>
              <button className="px-3 py-1.5 rounded-full hover:bg-[#101111] transition-colors">Recent</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {extensions.map((ext) => (
              <div
                key={ext.name}
                className="p-4 rounded-md bg-[#0d0d0d] border border-[#242728] hover:bg-[#101111] transition-colors flex items-center gap-4"
              >
                <div 
                  className="w-12 h-12 rounded-md flex items-center justify-center text-2xl shrink-0"
                  style={{ backgroundColor: ext.color + '20', border: '1px solid ' + ext.color + '40' }}
                >
                  {ext.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-body-strong text-white mb-0.5">{ext.name}</h3>
                  <p className="text-caption-md text-[#9c9c9d] truncate">{ext.description}</p>
                  <p className="text-caption-sm text-[#6a6b6c] mt-1">by {ext.author}</p>
                </div>
                <button className="px-4 py-1.5 rounded-md text-button-md bg-[#101111] text-white hover:bg-[#121212] border border-[#242728] transition-colors shrink-0">
                  Install
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="px-6 py-24 border-t border-[#242728]">
        <div className="max-w-[1240px] mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-[48px] leading-[1.1] font-medium text-[#f4f4f6] mb-4">
              Free for individuals.
            </h2>
            <p className="text-body-lg text-[#cdcdcd] max-w-2xl mx-auto">
              Upgrade to unlock more videos and advanced features.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto mb-16">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`p-6 rounded-lg border border-[#242728] ${
                  plan.featured ? 'bg-[#101111]' : 'bg-[#0d0d0d]'
                }`}
              >
                <div className="mb-6">
                  <h3 className="text-heading-sm text-[#f4f4f6] mb-1">{plan.name}</h3>
                  <div className="flex items-baseline gap-1 mb-1">
                    <span className="text-[40px] leading-[1.1] font-semibold text-white">{plan.price}</span>
                    <span className="text-body-sm text-[#9c9c9d]">{plan.period}</span>
                  </div>
                  <p className="text-body-sm text-[#9c9c9d]">{plan.videos}</p>
                </div>
                
                <Link
                  href={plan.featured ? "/signup" : "/pricing"}
                  className={`block w-full text-center py-2.5 px-4 rounded-md text-button-md transition-colors mb-6 ${
                    plan.featured 
                      ? 'bg-white text-black hover:bg-[#e8e8e8]' 
                      : 'bg-[#101111] text-white hover:bg-[#121212] border border-[#242728]'
                  }`}
                >
                  {plan.featured ? 'Get started' : 'Learn more'}
                </Link>
                
                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-body-sm text-[#cdcdcd]">
                      <Check className="w-4 h-4 text-[#59d499] shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Comparison table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-[#242728]">
                  <th className="text-left py-4 px-4 text-body-sm-strong text-[#f4f4f6]">Feature</th>
                  <th className="text-center py-4 px-4 text-body-sm-strong text-[#f4f4f6]">Free</th>
                  <th className="text-center py-4 px-4 text-body-sm-strong text-[#f4f4f6]">Pro</th>
                  <th className="text-center py-4 px-4 text-body-sm-strong text-[#f4f4f6]">Business</th>
                </tr>
              </thead>
              <tbody>
                {comparisonFeatures.map((feature, i) => (
                  <tr key={feature.name} className={i !== comparisonFeatures.length - 1 ? "border-b border-[#242728]" : ""}>
                    <td className="py-4 px-4 text-body-sm text-[#cdcdcd]">{feature.name}</td>
                    <td className="py-4 px-4 text-body-sm text-[#9c9c9d] text-center">{feature.free}</td>
                    <td className="py-4 px-4 text-body-sm text-[#9c9c9d] text-center">{feature.pro}</td>
                    <td className="py-4 px-4 text-body-sm text-[#9c9c9d] text-center">{feature.business}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="px-6 py-24 border-t border-[#242728]">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-[48px] leading-[1.1] font-medium text-[#f4f4f6] text-center mb-12">
            Frequently asked questions
          </h2>
          
          <div className="space-y-1">
            {[
              {
                q: "How long does it take?",
                a: "Most videos are ready in 2–5 minutes depending on the complexity of the flow and site load times."
              },
              {
                q: "What sites work?",
                a: "Any publicly accessible website works. We use a real browser to navigate, so dynamic JS-heavy apps are fully supported."
              },
              {
                q: "Can I edit the video?",
                a: "Not yet — the output is a polished MP4. We prioritize high-quality automated rendering so you don't need to edit."
              },
              {
                q: "What about login-protected sites?",
                a: "You can inject cookies or a Playwright storageState JSON to access authenticated pages safely."
              },
            ].map((faq) => (
              <details
                key={faq.q}
                className="group bg-[#0d0d0d] border border-[#242728] rounded-md overflow-hidden"
              >
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none select-none text-body-strong text-white hover:bg-[#101111] transition-colors">
                  <span>{faq.q}</span>
                  <ArrowRight className="w-5 h-5 text-[#9c9c9d] transition-transform group-open:rotate-90 shrink-0 ml-4" />
                </summary>
                <div className="px-5 pb-5 text-body-md text-[#cdcdcd] border-t border-[#242728]">
                  <div className="pt-4">{faq.a}</div>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-6 py-24 text-center border-t border-[#242728]">
        <h2 className="text-[48px] leading-[1.1] font-medium text-[#f4f4f6] mb-4">
          Ready to try it?
        </h2>
        <p className="text-body-lg text-[#cdcdcd] mb-8 max-w-lg mx-auto">
          Get 3 free videos. No credit card required.
        </p>
        <Link
          href="/signup"
          className="inline-flex items-center justify-center h-10 px-8 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors"
        >
          Get started for free →
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#242728] px-6 py-12">
        {/* Red stripe echo */}
        <div 
          className="h-px w-full opacity-20 mb-12" 
          style={{ background: "linear-gradient(90deg, #ff5757, #a1131a)" }} 
        />
        
        <div className="max-w-[1240px] mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
            {Object.entries(footerLinks).map(([category, links]) => (
              <div key={category}>
                <h3 className="text-body-sm-strong text-white mb-4">{category}</h3>
                <ul className="space-y-3">
                  {links.map((link) => (
                    <li key={link.label}>
                      <Link 
                        href={link.href}
                        className="text-body-sm text-[#9c9c9d] hover:text-white transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Newsletter */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-8 border-t border-[#242728]">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-[#121212] border border-[#242728] flex items-center justify-center text-body-sm-strong">
                DF
              </div>
              <span className="text-body-sm-strong">DemoFlow AI</span>
            </div>
            
            <div className="flex gap-2 w-full md:w-auto max-w-md">
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 h-9 px-3 rounded-md bg-[#101111] border border-[#242728] text-body-sm text-white placeholder:text-[#6a6b6c] focus:outline-none focus:border-[rgba(255,255,255,0.16)]"
              />
              <button className="h-9 px-4 rounded-md text-button-md bg-white text-black hover:bg-[#e8e8e8] transition-colors whitespace-nowrap">
                Subscribe
              </button>
            </div>
            
            <div className="text-caption-sm text-[#6a6b6c]">
              © {new Date().getFullYear()} DemoFlow AI
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
