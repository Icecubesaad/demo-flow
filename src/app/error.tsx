"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--canvas)] text-[var(--ink)] px-6 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6 bg-red-50">
        <AlertTriangle className="w-7 h-7 text-[var(--error)]" />
      </div>
      <h1 className="font-display text-[40px] leading-[1.0] font-extrabold tracking-tight mb-2">
        Something went wrong.
      </h1>
      <p className="text-body-lg text-[var(--charcoal)] max-w-md mb-8">
        An unexpected error occurred. We&apos;ve logged it and will investigate.
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--surface-card)] border border-[var(--hairline-strong)] text-[var(--ink)] text-button-md font-semibold hover:bg-[var(--surface-bone)] transition-colors"
        >
          <RotateCcw className="w-4 h-4" /> Try again
        </button>
        <Link
          href="/"
          className="inline-flex items-center h-12 px-6 rounded-full bg-[var(--surface-dark)] text-white text-button-md font-semibold hover:bg-black transition-colors"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
