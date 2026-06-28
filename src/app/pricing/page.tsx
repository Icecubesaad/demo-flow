import Link from "next/link";
import { Check, X } from "lucide-react";
import { PrimaryNav } from "@/components/primary-nav";
import { Footer } from "@/components/footer";

export const metadata = {
  title: "Pricing — DemoFlow AI",
  description: "Simple pricing for cinematic demo video generation. Start free, upgrade when you need more.",
};

const plans = [
  { name: "Hobby",  price: "$0",  period: "forever", videos: "3 successful videos lifetime",  videoLength: "Up to 90s", quality: "1080p HD", watermark: "Subtle DemoFlow", emailDelivery: true,  apiAccess: false, priorityQueue: false, support: "Community", cta: "Sign up free", href: "/signup",            featured: false, blurb: "Three successful renders. Forever." },
  { name: "Pro",    price: "$19", period: "/mo",     videos: "10 successful videos / month",  videoLength: "Up to 90s", quality: "Up to 4K", watermark: "None",            emailDelivery: true,  apiAccess: false, priorityQueue: true,  support: "Email + chat", cta: "Get Pro",         href: "/api/checkout?plan=pro",    featured: true,  blurb: "For founders shipping launch trailers." },
  { name: "Studio", price: "$49", period: "/mo",     videos: "50 successful videos / month",  videoLength: "Up to 90s", quality: "Up to 4K", watermark: "Custom branding", emailDelivery: true,  apiAccess: true,  priorityQueue: true,  support: "Dedicated",    cta: "Get Studio",      href: "/api/checkout?plan=studio", featured: false, blurb: "Teams producing launch reels at scale." },
];

const rows = [
  { label: "Videos",          key: "videos" },
  { label: "Video length",    key: "videoLength" },
  { label: "Quality",         key: "quality" },
  { label: "Watermark",       key: "watermark" },
  { label: "Email delivery",  key: "emailDelivery", type: "boolean" },
  { label: "Priority queue",  key: "priorityQueue", type: "boolean" },
  { label: "API access",      key: "apiAccess",     type: "boolean" },
  { label: "Support",         key: "support" },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <PrimaryNav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="hero-mesh absolute inset-0 opacity-90" aria-hidden />
        <div className="absolute inset-0 grain opacity-15 mix-blend-overlay" aria-hidden />
        <div className="relative max-w-[1280px] mx-auto px-6 pt-16 pb-32 lg:pt-20 lg:pb-44 text-center">
          <span className="inline-flex items-center h-7 px-3 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-caption-md font-mono uppercase tracking-[0.1em] text-white">Pricing</span>
          <h1 className="mt-6 text-display-xxl text-white">
            Three plans.<br />
            <span className="italic font-light">One outcome.</span>
          </h1>
          <p className="mt-8 max-w-xl mx-auto text-body-lg text-white/90">
            Start free. Upgrade only when you need 4K, no watermarks, and a priority lane on launch day.
          </p>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-24 pointer-events-none" style={{ background: "linear-gradient(to bottom, transparent, var(--canvas))" }} aria-hidden />
      </section>

      <section className="px-6 -mt-24 relative z-10 pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
          {plans.map((p) => (
            <PlanCard key={p.name} plan={p} />
          ))}
        </div>
      </section>

      {/* Compare table */}
      <section className="px-6 pb-24 lg:pb-32">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-display-md mb-8">Compare features</h2>
          <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] overflow-hidden">
            <div className="grid grid-cols-4 px-6 py-4 border-b border-[var(--hairline)] bg-[var(--surface-bone)]">
              <div className="text-caption-md uppercase tracking-[0.1em] text-[var(--charcoal)]">Feature</div>
              {plans.map((p) => (
                <div key={p.name} className="text-body-sm-strong text-[var(--ink)]">{p.name}</div>
              ))}
            </div>
            {rows.map((r) => (
              <div key={r.key} className="grid grid-cols-4 px-6 py-4 border-b border-[var(--hairline)] last:border-b-0">
                <div className="text-body-sm text-[var(--charcoal)]">{r.label}</div>
                {plans.map((p) => {
                  const v = (p as Record<string, unknown>)[r.key];
                  return (
                    <div key={p.name} className="text-body-sm-strong text-[var(--ink)]">
                      {r.type === "boolean"
                        ? (v ? <Check className="w-4 h-4 text-[var(--success)]" /> : <X className="w-4 h-4 text-[var(--ash)]" />)
                        : String(v)}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Q&A */}
      <section className="px-6 pb-24 bg-[var(--surface-bone)] py-24">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-display-md mb-8 text-center">Common questions</h2>
          <dl className="space-y-6">
            <FAQRow q="Can I switch plans later?" a="Yes — upgrade or downgrade any time. Changes are prorated automatically and reflected on your next invoice." />
            <FAQRow q="What payment methods do you accept?" a="All major credit cards via Stripe. ACH and invoicing are available on Studio plans on request." />
            <FAQRow q="Do videos roll over?" a="Unused videos do not roll over. Quotas reset at the start of each billing period." />
            <FAQRow q="What sites are supported?" a="DemoFlow is a curated beta for standard websites, docs, ecommerce browsing, and SaaS dashboards. CAPTCHA, bot-protected sites, canvas apps, and complex iframe apps fail clearly instead of consuming a successful-video credit." />
            <FAQRow q="Do you offer refunds?" a="We don&apos;t offer refunds for partial billing periods, but you can cancel anytime and keep access through the period." />
          </dl>
        </div>
      </section>

      <Footer />
    </div>
  );
}

function PlanCard({ plan }: { plan: typeof plans[number] }) {
  const main = (
    <>
      <div className="font-display text-[44px] leading-none font-extrabold tracking-tight">{plan.name}</div>
      <p className="mt-3 text-body-md max-w-xs">{plan.blurb}</p>
      <div className="mt-7 flex items-baseline gap-1">
        <span className="font-display text-[56px] leading-none font-extrabold tracking-tight">{plan.price}</span>
        <span className="text-body-md">{plan.period}</span>
      </div>
    </>
  );

  if (plan.featured) {
    return (
      <div className="relative rounded-3xl p-8 text-white overflow-hidden bg-[var(--surface-dark)] shadow-[0_30px_60px_rgb(0_0_0/0.2)]">
        <div className="absolute inset-0 colorful-mesh opacity-50" aria-hidden />
        <div className="relative">
          <div className="flex justify-end mb-2">
            <span className="inline-flex items-center h-7 px-3 rounded-full text-caption-md font-semibold bg-[var(--primary)] text-white">Most popular</span>
          </div>
          {main}
          <Link href={plan.href} className="mt-7 block text-center w-full h-12 leading-[3rem] rounded-full bg-white text-[var(--ink)] font-semibold text-button-md hover:bg-white/90 transition-colors">
            {plan.cta} →
          </Link>
          <ul className="mt-7 space-y-2.5">
            <PlanFeature dark>{plan.videos}</PlanFeature>
            <PlanFeature dark>{plan.quality}</PlanFeature>
            <PlanFeature dark>{plan.watermark === "None" ? "No watermark" : plan.watermark}</PlanFeature>
            {plan.priorityQueue && <PlanFeature dark>Priority render queue</PlanFeature>}
            <PlanFeature dark>{plan.support} support</PlanFeature>
          </ul>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-3xl p-8 bg-[var(--surface-card)] border border-[var(--hairline)] text-[var(--ink)]">
      {main}
      <Link href={plan.href} className="mt-7 block text-center w-full h-12 leading-[3rem] rounded-full bg-[var(--surface-card)] border border-[var(--hairline-strong)] text-[var(--ink)] font-semibold text-button-md hover:bg-[var(--surface-bone)] transition-colors">
        {plan.cta}
      </Link>
      <ul className="mt-7 space-y-2.5">
        <PlanFeature>{plan.videos}</PlanFeature>
        <PlanFeature>{plan.quality}</PlanFeature>
        <PlanFeature>{plan.watermark === "None" ? "No watermark" : plan.watermark}</PlanFeature>
        {plan.apiAccess && <PlanFeature>API access</PlanFeature>}
        <PlanFeature>{plan.support} support</PlanFeature>
      </ul>
    </div>
  );
}

function PlanFeature({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <li className={`flex gap-2.5 text-body-sm ${dark ? "text-white/90" : "text-[var(--body)]"}`}>
      <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: dark ? "#ff9a7a" : "var(--success)" }} />
      <span>{children}</span>
    </li>
  );
}

function FAQRow({ q, a }: { q: string; a: string }) {
  return (
    <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] p-6">
      <dt className="text-heading-sm mb-2 text-[var(--ink)]">{q}</dt>
      <dd className="text-body-md text-[var(--charcoal)]">{a}</dd>
    </div>
  );
}
