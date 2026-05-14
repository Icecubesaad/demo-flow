"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase-browser";
import { Logo } from "./logo";
import { LogOut, Plus, ChevronDown, CreditCard, Sparkles } from "lucide-react";

interface DashboardNavbarProps {
  usage?: { used: number; quota: number; tier: string } | null;
}

export default function DashboardNavbar({ usage }: DashboardNavbarProps) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUserEmail(data.user.email ?? null);
    });
  }, []);

  async function handleLogout() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  const remaining = usage ? Math.max(0, usage.quota - usage.used) : 0;
  const pct = usage && usage.quota > 0 ? Math.min(100, (usage.used / usage.quota) * 100) : 0;

  return (
    <nav className="sticky top-0 z-50 h-[60px] bg-[var(--canvas)]/85 backdrop-blur-md border-b border-[var(--hairline)]">
      <div className="max-w-[1280px] mx-auto px-6 h-full flex items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <Logo href="/dashboard" />
          <div className="hidden md:flex items-center gap-1">
            <Link
              href="/dashboard"
              className="px-3 py-2 rounded-full text-button-sm text-[var(--ink)] hover:bg-[var(--surface-bone)] transition-colors"
            >
              Library
            </Link>
            <Link
              href="/pricing"
              className="px-3 py-2 rounded-full text-button-sm text-[var(--charcoal)] hover:text-[var(--ink)] hover:bg-[var(--surface-bone)] transition-colors"
            >
              Plans
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {usage && (
            <div className="hidden md:flex items-center gap-3 px-3 py-1.5 rounded-full bg-[var(--surface-card)] border border-[var(--hairline)]">
              <span className="text-caption-sm text-[var(--charcoal)]">
                <span className="font-mono text-[var(--ink)]">{remaining}</span>
                <span className="text-[var(--ash)]">/{usage.quota}</span> left
              </span>
              <div className="w-14 h-1.5 rounded-full bg-[var(--surface-bone)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: "linear-gradient(90deg, #ea2804, #ec4899)",
                  }}
                />
              </div>
              <span className="text-caption-sm capitalize text-[var(--ash)] font-medium">
                {usage.tier}
              </span>
            </div>
          )}

          <button
            onClick={() => router.push("/dashboard/new")}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[var(--primary)] text-white text-button-sm font-semibold hover:bg-[var(--primary-deep)] transition-colors shadow-[0_4px_14px_rgb(234_40_4_/0.25)]"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New video</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="inline-flex items-center gap-1 pr-1 pl-1 h-10 rounded-full bg-[var(--surface-card)] border border-[var(--hairline)] hover:bg-[var(--surface-bone)] transition-colors"
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-caption-md font-semibold"
                style={{ background: "linear-gradient(135deg, #ea2804, #7c3aed)" }}
              >
                {userEmail ? userEmail[0]?.toUpperCase() : "U"}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--charcoal)]" />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl shadow-2xl shadow-black/10 z-50 p-2 bg-[var(--surface-card)] border border-[var(--hairline)]">
                <div className="px-3 py-2 mb-1 border-b border-[var(--hairline)]">
                  <div className="text-caption-sm text-[var(--ash)]">Signed in as</div>
                  <div className="text-body-sm-strong text-[var(--ink)] truncate">
                    {userEmail ?? "User"}
                  </div>
                </div>
                <Link
                  href="/api/billing-portal"
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-body-sm text-[var(--ink)] hover:bg-[var(--surface-bone)]"
                >
                  <CreditCard className="w-4 h-4 text-[var(--charcoal)]" />
                  Billing & subscription
                </Link>
                <Link
                  href="/pricing"
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-body-sm text-[var(--ink)] hover:bg-[var(--surface-bone)]"
                >
                  <Sparkles className="w-4 h-4 text-[var(--charcoal)]" />
                  Upgrade plan
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-body-sm text-[var(--error)] hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" /> Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
