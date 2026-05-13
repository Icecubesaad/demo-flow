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

function Logo() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 group">
      <div className="w-8 h-8 rounded-md flex items-center justify-center text-body-sm-strong transition-all bg-[#121212] border border-[#242728] text-white">
        DF
      </div>
      <span className="text-body-sm-strong hidden sm:inline text-white">
        DemoFlow AI
      </span>
    </Link>
  );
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

  return (
    <nav className="flex items-center justify-between px-6 h-14 backdrop-blur-md sticky top-0 z-50 bg-[rgba(7,8,10,0.8)] border-b border-[#242728]">
      <div className="flex items-center gap-4">
        <Logo />
      </div>

      <div className="flex items-center gap-3">
        {usage && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full text-caption-sm bg-[#101111] border border-[#242728]">
            <span className="text-[#9c9c9d]">Usage</span>
            <span className="font-mono text-white">
              {remaining}/{usage.quota}
            </span>
            <span className="capitalize text-[#6a6b6c]">{usage.tier}</span>
          </div>
        )}

        <Button
          variant="tertiary"
          size="sm"
          onClick={() => router.push("/dashboard/new")}
          className="gap-1"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Generate</span>
        </Button>

        <div className="relative">
          <button 
            className="w-8 h-8 rounded-full flex items-center justify-center transition-colors bg-[#101111] border border-[#242728] hover:bg-[#121212]"
            onClick={() => setShowMenu(!showMenu)}
          >
            <User className="w-4 h-4 text-[#9c9c9d]" />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-lg shadow-2xl z-50 p-2 bg-[#0d0d0d] border border-[#242728]">
              <div className="px-3 py-2 text-caption-sm mb-1 truncate text-[#9c9c9d] border-b border-[#242728]">
                {userEmail ?? "User"}
              </div>
              <Link
                href="/api/billing-portal"
                className="block px-3 py-2 rounded-md text-body-sm transition-colors text-[#cdcdcd] hover:bg-[#101111] hover:text-white"
              >
                Manage subscription
              </Link>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-md text-body-sm transition-colors flex items-center gap-2 text-[#ff6161] hover:bg-[rgba(255,97,97,0.15)]"
              >
                <LogOut className="w-3.5 h-3.5" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
