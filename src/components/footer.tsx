"use client";

"use client";

import Link from "next/link";
import { useState } from "react";

const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Pricing", href: "/pricing" },
      { label: "How it works", href: "#how-it-works" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "#" },
      { label: "Blog", href: "#" },
      { label: "Contact", href: "mailto:hello@demoflow.app" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Service", href: "/tos" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
  },
];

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

export function Footer() {
  const [email, setEmail] = useState("");

  return (
    <footer 
      style={{
        backgroundColor: 'var(--color-canvas)',
        borderTopWidth: '1px',
        borderColor: 'var(--color-hairline)'
      }}
    >
      {/* Faint red stripe echo at top */}
      <div 
        className="h-1 w-full opacity-30" 
        style={{ 
          background: "linear-gradient(90deg, #ff5757, #a1131a)" 
        }} 
      />

      <div className="max-w-[1240px] mx-auto px-6 py-16">
        {/* Link grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 mb-12">
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <Logo />
            <p className="mt-4 text-body-sm max-w-xs" style={{ color: 'var(--color-body)' }}>
              Generate cinematic product demo videos from any URL.
            </p>
          </div>
          {footerColumns.map((col) => (
            <div key={col.title}>
              <h4 className="text-body-sm-strong mb-4" style={{ color: 'var(--color-on-dark)' }}>
                {col.title}
              </h4>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-body-sm transition-colors"
                      style={{ color: 'var(--color-body)' }}
                      onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-on-dark)'}
                      onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-body)'}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom row */}
        <div 
          className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pt-8"
          style={{
            borderTopWidth: '1px',
            borderColor: 'var(--color-hairline)'
          }}
        >
          <div className="text-caption-sm" style={{ color: 'var(--color-mute)' }}>
            &copy; {new Date().getFullYear()} DemoFlow AI
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <input
              type="email"
              placeholder="Subscribe to updates"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 md:w-64 h-9 px-3 rounded-md text-body-md transition-colors focus:outline-none"
              style={{
                backgroundColor: 'var(--color-surface-elevated)',
                borderWidth: '1px',
                borderColor: 'var(--color-hairline)',
                color: 'var(--color-on-dark)'
              }}
              onFocus={(e) => e.currentTarget.style.borderColor = 'var(--color-hairline-strong)'}
              onBlur={(e) => e.currentTarget.style.borderColor = 'var(--color-hairline)'}
            />
            <button
              type="button"
              className="h-9 px-4 rounded-md text-button-md transition-colors shrink-0"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--color-primary-pressed)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--color-primary)'}
            >
              Subscribe
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
