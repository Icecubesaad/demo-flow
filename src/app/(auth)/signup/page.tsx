"use client";

import { useState } from "react";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell } from "@/components/auth-shell";
import { ArrowRight, Check } from "lucide-react";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    const supabase = createBrowserSupabaseClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    if (error) setError(error.message);
    else setMessage("Check your email to confirm your account.");
  }

  return (
    <AuthShell
      title="Create your account."
      subtitle="Three free renders. No credit card. Two minutes from URL to MP4."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-[var(--link)] font-semibold hover:text-[var(--primary-deep)]">
            Sign in →
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" minLength={6} />
        </div>
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-body-sm text-[var(--error)]">{error}</div>
        )}
        {message && (
          <div className="px-4 py-3 rounded-2xl bg-green-50 border border-green-200 text-body-sm text-[var(--success)]">{message}</div>
        )}
        <Button type="submit" disabled={loading} size="lg" className="w-full">
          {loading ? "Creating account..." : <>Create account <ArrowRight className="w-4 h-4 ml-2" /></>}
        </Button>

        <ul className="pt-3 grid grid-cols-1 gap-2 text-caption-md text-[var(--charcoal)]">
          <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--success)]" /> Three free lifetime renders</li>
          <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--success)]" /> 1080p HD output, ready in 2–5 minutes</li>
          <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--success)]" /> No credit card required</li>
        </ul>

        <p className="text-caption-md text-[var(--ash)]">
          By signing up you agree to our{" "}
          <Link href="/tos" className="text-[var(--charcoal)] underline">Terms</Link> and{" "}
          <Link href="/privacy" className="text-[var(--charcoal)] underline">Privacy Policy</Link>.
        </p>
      </form>
    </AuthShell>
  );
}
