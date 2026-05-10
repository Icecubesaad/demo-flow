"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a0a12] text-white px-6">
      <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-6">
        <AlertTriangle className="w-8 h-8 text-zinc-500" />
      </div>
      <h1 className="font-heading text-3xl font-extrabold mb-2">Something went wrong</h1>
      <p className="text-zinc-400 text-sm mb-8 max-w-sm text-center">
        An unexpected error occurred. We&apos;ve logged it and will investigate.
      </p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors font-heading font-bold text-sm"
        >
          Try again
        </button>
        <Link
          href="/"
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-sm shadow-[0_0_20px_rgba(99,102,241,0.3)]"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
