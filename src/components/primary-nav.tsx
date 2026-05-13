"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 group">
      <div 
        className="w-8 h-8 rounded-md flex items-center justify-center text-body-sm-strong transition-all"
        style={{
          backgroundColor: 'var(--color-surface-card)',
          borderWidth: '1px',
          borderColor: 'var(--color-hairline)',
          color: 'var(--color-on-dark)'
        }}
      >
        DF
      </div>
      <span className="text-body-sm-strong" style={{ color: 'var(--color-on-dark)' }}>
        DemoFlow AI
      </span>
    </Link>
  );
}

const navLinks = [
  { label: "Pricing", href: "/pricing" },
  { label: "Features", href: "#features" },
  { label: "FAQ", href: "#faq" },
];

export function PrimaryNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header 
      className="sticky top-0 z-50 h-14 backdrop-blur-md"
      style={{
        backgroundColor: 'rgb(7 8 10 / 0.8)',
        borderBottomWidth: '1px',
        borderColor: 'var(--color-hairline)'
      }}
    >
      <div className="max-w-[1240px] mx-auto px-6 h-full flex items-center justify-between">
        <Logo />

        {/* Desktop center nav cluster */}
        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-3 py-2 rounded-md text-body-sm-strong transition-colors"
              style={{ color: 'var(--color-mute)' }}
              onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-on-dark)'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-mute)'}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop right cluster */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/login"
            className="px-3 py-2 rounded-md text-body-sm-strong transition-colors"
            style={{ color: 'var(--color-mute)' }}
            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-on-dark)'}
            onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-mute)'}
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center h-9 px-4 rounded-md text-button-md transition-colors"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--color-primary-pressed)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--color-primary)'}
          >
            Get started
          </Link>
        </div>

        {/* Mobile hamburger + CTA */}
        <div className="flex md:hidden items-center gap-3">
          <Link
            href="/signup"
            className="inline-flex items-center justify-center h-9 px-4 rounded-md text-button-md transition-colors"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--color-primary-pressed)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--color-primary)'}
          >
            Get started
          </Link>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-2 rounded-md transition-colors"
            style={{ color: 'var(--color-on-dark)' }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--color-surface-elevated)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div 
          className="md:hidden fixed inset-0 top-14 z-40"
          style={{
            backgroundColor: 'var(--color-canvas)',
            borderTopWidth: '1px',
            borderColor: 'var(--color-hairline)'
          }}
        >
          <div className="p-6 flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-3 rounded-md text-body-md transition-colors"
                style={{ color: 'var(--color-mute)' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--color-on-dark)';
                  e.currentTarget.style.backgroundColor = 'var(--color-surface-elevated)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--color-mute)';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="px-3 py-3 rounded-md text-body-md transition-colors"
              style={{ color: 'var(--color-mute)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--color-on-dark)';
                e.currentTarget.style.backgroundColor = 'var(--color-surface-elevated)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--color-mute)';
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              Sign in
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
