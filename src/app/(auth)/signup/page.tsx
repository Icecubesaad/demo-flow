"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignupPage() {
  const router = useRouter();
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
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    
    setLoading(false);
    
    if (error) {
      setError(error.message);
    } else {
      setMessage("Check your email to confirm your account.");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#07080a] text-white px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="w-10 h-10 rounded-md bg-[#121212] border border-[#242728] flex items-center justify-center text-body-sm-strong">
              DF
            </div>
            <span className="text-body-sm-strong text-white">
              DemoFlow AI
            </span>
          </Link>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle>Create your account</CardTitle>
            <CardDescription>
              Get started with 3 free videos. No credit card required.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  minLength={6}
                />
                <p className="text-caption-sm text-[#9c9c9d]">
                  Must be at least 6 characters
                </p>
              </div>
              
              {error && (
                <div className="p-3 rounded-md bg-[rgba(255,97,97,0.15)] border border-[#242728] text-body-sm text-[#ff6161]">
                  {error}
                </div>
              )}
              
              {message && (
                <div className="p-3 rounded-md bg-[rgba(89,212,153,0.15)] border border-[#242728] text-body-sm text-[#59d499]">
                  {message}
                </div>
              )}
              
              <Button
                type="submit"
                disabled={loading}
                className="w-full"
              >
                {loading ? "Creating account..." : "Create account"}
              </Button>
            </form>
            
            <div className="mt-6">
              <p className="text-caption-sm text-[#9c9c9d] text-center mb-4">
                By signing up, you agree to our{" "}
                <Link href="/tos" className="text-white hover:text-[#cdcdcd] transition-colors">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-white hover:text-[#cdcdcd] transition-colors">
                  Privacy Policy
                </Link>
              </p>
              
              <div className="text-center">
                <span className="text-body-sm text-[#9c9c9d]">
                  Already have an account?{" "}
                </span>
                <Link 
                  href="/login" 
                  className="text-body-sm text-white hover:text-[#cdcdcd] transition-colors"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
