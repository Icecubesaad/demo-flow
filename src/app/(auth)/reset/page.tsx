"use client";

import { useState } from "react";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth-shell";

export default function ResetPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    const supabase = createBrowserSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback`,
    });
    setLoading(false);
    if (error) setError(error.message);
    else setMessage("Check your email for a reset link.");
  }

  return (
    <AuthShell
      title="Reset your password."
      subtitle="Enter your email and we&apos;ll send you a secure reset link."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="text-[var(--link)] font-semibold hover:text-[var(--primary-deep)]">
            Back to sign in →
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </div>
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-body-sm text-[var(--error)]">{error}</div>
        )}
        {message && (
          <div className="px-4 py-3 rounded-2xl bg-green-50 border border-green-200 text-body-sm text-[var(--success)]">{message}</div>
        )}
        <Button type="submit" disabled={loading} size="lg" className="w-full">
          {loading ? "Sending..." : "Send reset link"}
        </Button>
      </form>
    </AuthShell>
  );
}
