import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--canvas)] text-[var(--ink)] px-6 text-center relative overflow-hidden">
      <div className="absolute inset-0 hero-mesh opacity-25" aria-hidden />
      <div className="absolute inset-0 grain opacity-10 mix-blend-overlay" aria-hidden />
      <div className="relative">
        <div
          className="font-display font-extrabold tracking-tight leading-[0.85]"
          style={{ fontSize: "clamp(96px, 22vw, 240px)", color: "var(--primary)" }}
        >
          404
        </div>
        <h1 className="mt-2 font-display text-[40px] leading-[1.0] font-extrabold tracking-tight">
          Cut. That page doesn&apos;t exist.
        </h1>
        <p className="mt-4 text-body-lg text-[var(--charcoal)] max-w-md mx-auto">
          The link you followed may be broken or the page may have moved.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--surface-dark)] text-white text-button-md font-semibold hover:bg-black transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </Link>
      </div>
    </div>
  );
}
