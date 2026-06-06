"use client";

import Link from "next/link";

const GithubIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" {...p}>
    <path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2.9-.3 1.9-.4 2.9-.4s2 .1 2.9.4c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z"/>
  </svg>
);
const TwitterIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" {...p}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);
const LinkedinIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" {...p}>
    <path d="M19 0h-14C2.2 0 0 2.2 0 5v14c0 2.8 2.2 5 5 5h14c2.8 0 5-2.2 5-5V5c0-2.8-2.2-5-5-5zM8 19H5V8h3v11zM6.5 6.7a1.7 1.7 0 110-3.5 1.7 1.7 0 010 3.5zM20 19h-3v-5.6c0-1.4-.5-2.4-1.8-2.4-1 0-1.6.7-1.9 1.4-.1.2-.1.6-.1.9V19h-3V8h3v1.3c.4-.7 1.2-1.6 2.9-1.6 2.1 0 3.7 1.4 3.7 4.4V19z"/>
  </svg>
);

const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Pricing", href: "/pricing" },
      { label: "Showcase", href: "/#showcase" },
    ],
  },
  {
    title: "Use cases",
    links: [
      { label: "SaaS demos", href: "#" },
      { label: "Marketing sites", href: "#" },
      { label: "E-commerce", href: "#" },
      { label: "Dashboards", href: "#" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "#" },
      { label: "Blog", href: "#" },
      { label: "Changelog", href: "#" },
      { label: "Contact", href: "mailto:hello@demoflow.app" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/tos" },
      { label: "Privacy", href: "/privacy" },
      { label: "Security", href: "#" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-black text-[var(--on-dark)]">
      <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-24">
        {/* Top — wordmark + tagline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mb-16">
          <div className="lg:col-span-5">
            <div
              className="font-display font-extrabold tracking-tight leading-[0.9] text-white"
              style={{ fontSize: "clamp(48px, 7vw, 96px)" }}
            >
              Make<br />
              <span
                style={{
                  background:
                    "linear-gradient(90deg, #ff6a3d 0%, #ec4899 50%, #f59e0b 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                cinema.
              </span>
            </div>
            <p className="mt-6 text-body-md text-[var(--on-dark-mute)] max-w-sm">
              Cinematic product demo videos, generated from a URL and a sentence.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 md:grid-cols-4 gap-8">
            {footerColumns.map((col) => (
              <div key={col.title}>
                <h4 className="text-caption-md uppercase tracking-[0.1em] text-white/60 mb-4 font-medium">
                  {col.title}
                </h4>
                <ul className="space-y-3">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-body-sm text-white/85 hover:text-white transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom row */}
        <div className="flex flex-col-reverse md:flex-row items-start md:items-center justify-between gap-6 pt-8 border-t border-white/10">
          <div className="text-caption-md text-white/55">
            © {new Date().getFullYear()} DemoFlow AI. All rights reserved.
          </div>
          <div className="flex items-center gap-2">
            <SocialLink href="#" label="GitHub"><GithubIcon /></SocialLink>
            <SocialLink href="#" label="Twitter"><TwitterIcon /></SocialLink>
            <SocialLink href="#" label="LinkedIn"><LinkedinIcon /></SocialLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

function SocialLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      aria-label={label}
      className="w-9 h-9 inline-flex items-center justify-center rounded-full border border-white/15 text-white/80 hover:bg-white/10 hover:text-white transition-colors"
    >
      {children}
    </a>
  );
}
