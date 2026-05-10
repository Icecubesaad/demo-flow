"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { LogOut, Plus, User } from "lucide-react";

interface DashboardNavbarProps {
  usage?: { used: number; quota: number; tier: string } | null;
}

export default function DashboardNavbar({ usage }: DashboardNavbarProps) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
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

  return (
    <nav className="flex items-center justify-between px-6 py-4 border-b border-white/5 backdrop-blur-md bg-[#05050A]/80 sticky top-0 z-50">
      <div className="flex items-center gap-4">
        <Link href="/dashboard" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 via-indigo-500 to-blue-500 flex items-center justify-center font-heading font-bold text-sm shadow-[0_0_15px_rgba(99,102,241,0.5)] group-hover:shadow-[0_0_25px_rgba(99,102,241,0.7)] transition-all">
            DF
          </div>
          <span className="font-heading font-semibold text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/80 hidden sm:inline">
            DemoFlow AI
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-3">
        {usage && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/5 text-xs text-zinc-400">
            <span className="text-zinc-500">Usage</span>
            <span className="font-mono text-white">{remaining}/{usage.quota}</span>
            <span className="text-zinc-600 capitalize">{usage.tier}</span>
          </div>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/dashboard/new")}
          className="border-white/10 bg-white/5 hover:bg-white/10 text-white gap-1"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Generate</span>
        </Button>

        <div className="relative group">
          <button className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors">
            <User className="w-4 h-4 text-zinc-400" />
          </button>
          <div className="absolute right-0 top-full mt-2 w-56 rounded-xl bg-[#0f0f13] border border-white/10 shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 p-2">
            <div className="px-3 py-2 text-xs text-zinc-500 border-b border-white/5 mb-1 truncate">
              {userEmail ?? "User"}
            </div>
            <Link
              href="/api/billing-portal"
              className="block px-3 py-2 rounded-lg text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Manage subscription
            </Link>
            <button
              onClick={handleLogout}
              className="w-full text-left px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-colors flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" /> Log out
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
