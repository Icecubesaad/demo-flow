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
    <div className="min-h-screen flex flex-col items-center justify-center text-white px-6" style={{ backgroundColor: 'var(--canvas)' }}>
      <div className="w-16 h-16 rounded-lg flex items-center justify-center mb-6" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--hairline)' }}>
        <AlertTriangle className="w-8 h-8" style={{ color: 'var(--mute)' }} />
      </div>
      <h1 className="font-heading text-3xl font-extrabold mb-2" style={{ color: 'var(--on-dark)' }}>Something went wrong</h1>
      <p className="text-sm mb-8 max-w-sm text-center" style={{ color: 'var(--mute)' }}>
        An unexpected error occurred. We&apos;ve logged it and will investigate.
      </p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="px-6 py-3 rounded-lg transition-colors font-heading font-bold text-sm"
          style={{ backgroundColor: 'var(--surface-elevated)', border: '1px solid var(--hairline)', color: 'var(--on-dark)' }}
        >
          Try again
        </button>
        <Link
          href="/"
          className="px-6 py-3 rounded-lg transition-all font-heading font-bold text-sm"
          style={{ backgroundColor: 'var(--on-dark)', color: 'var(--canvas)' }}
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
