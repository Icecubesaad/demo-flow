"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";

const GithubIcon = (p: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" {...p}>
    <path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2.9-.3 1.9-.4 2.9-.4s2 .1 2.9.4c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z"/>
  </svg>
);
import { useState } from "react";
import { Logo } from "./logo";

const navLinks = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Showcase", href: "/#showcase" },
  { label: "Pricing", href: "/pricing" },
];

export function PrimaryNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 h-[60px] bg-[var(--canvas)]/85 backdrop-blur-md border-b border-[var(--hairline)]">
      <div className="max-w-[1280px] mx-auto px-6 h-full flex items-center justify-between gap-6">
        <Logo />

        <nav className="hidden lg:flex items-center gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-3 py-2 rounded-full text-button-sm text-[var(--charcoal)] hover:text-[var(--ink)] hover:bg-[var(--surface-bone)] transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[var(--surface-card)] border border-[var(--hairline)] text-[var(--ink)] hover:bg-[var(--surface-bone)] transition-colors"
            aria-label="GitHub"
          >
            <GithubIcon />
          </a>
          <Link
            href="/login"
            className="px-3 py-2 text-button-sm text-[var(--charcoal)] hover:text-[var(--ink)] transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-[var(--primary)] text-white text-button-sm font-semibold hover:bg-[var(--primary-deep)] transition-colors shadow-[0_4px_14px_rgb(234_40_4_/0.25)]"
          >
            Get started
          </Link>
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <Link
            href="/signup"
            className="inline-flex items-center justify-center h-9 px-4 rounded-full bg-[var(--primary)] text-white text-button-sm hover:bg-[var(--primary-deep)] transition-colors"
          >
            Get started
          </Link>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[var(--surface-card)] border border-[var(--hairline)] text-[var(--ink)]"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden absolute inset-x-0 top-[60px] bg-[var(--canvas)] border-b border-[var(--hairline)]">
          <div className="p-4 flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="px-4 py-3 rounded-xl text-body-md text-[var(--ink)] hover:bg-[var(--surface-bone)] transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="px-4 py-3 rounded-xl text-body-md text-[var(--ink)] hover:bg-[var(--surface-bone)] transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
