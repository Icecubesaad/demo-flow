import Link from "next/link";
import { Logo } from "./logo";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--canvas)] text-[var(--ink)]">
      {/* Left — form */}
      <div className="flex flex-col px-6 py-8 lg:px-16">
        <Logo />
        <div className="flex-1 flex items-center">
          <div className="w-full max-w-md mx-auto">
            <h1 className="font-display text-[44px] leading-[1.0] font-extrabold tracking-tight mb-3">
              {title}
            </h1>
            <p className="text-body-md text-[var(--charcoal)] mb-8">{subtitle}</p>
            {children}
            {footer && <div className="mt-8 text-body-sm text-[var(--charcoal)]">{footer}</div>}
          </div>
        </div>
        <div className="text-caption-md text-[var(--ash)] flex flex-wrap gap-4">
          <Link href="/tos" className="hover:text-[var(--ink)] transition-colors">Terms</Link>
          <Link href="/privacy" className="hover:text-[var(--ink)] transition-colors">Privacy</Link>
          <span className="ml-auto">© {new Date().getFullYear()} DemoFlow AI</span>
        </div>
      </div>

      {/* Right — promo */}
      <div className="hidden lg:block relative overflow-hidden bg-[var(--surface-dark)]">
        <div className="absolute inset-0 hero-mesh opacity-90" />
        <div className="absolute inset-0 grain opacity-15 mix-blend-overlay" />
        <div className="relative h-full p-16 flex flex-col justify-between text-white">
          <span className="inline-flex items-center h-7 px-3 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-caption-md w-fit">
            Trusted by 1,200+ founders
          </span>
          <div>
            <div
              className="font-display font-extrabold tracking-tight leading-[0.9]"
              style={{ fontSize: "clamp(56px, 6vw, 96px)" }}
            >
              From URL <br />
              <span className="italic font-light">to cinema</span> <br />
              <span
                style={{
                  background:
                    "linear-gradient(90deg, #fff, #ffd28a 50%, #ffa07a)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                in minutes.
              </span>
            </div>
            <p className="mt-8 text-body-lg text-white/85 max-w-md">
              DemoFlow records, scripts, and renders Screen-Studio-grade product
              demos automatically. No editor. No designer. Just a polished MP4.
            </p>
          </div>
          <blockquote className="text-body-md text-white/80 max-w-md border-l-2 border-white/30 pl-4">
            &quot;We replaced a $4k/mo agency with DemoFlow for our launch trailers.&quot;
            <footer className="mt-3 text-caption-md text-white/60">— Aiyana K., founder of Heron AI</footer>
          </blockquote>
        </div>
      </div>
    </div>
  );
}
