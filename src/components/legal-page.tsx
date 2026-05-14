import { PrimaryNav } from "./primary-nav";
import { Footer } from "./footer";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <PrimaryNav />

      <header className="relative overflow-hidden border-b border-[var(--hairline)]">
        <div className="hero-mesh absolute inset-0 opacity-90" aria-hidden />
        <div className="absolute inset-0 grain opacity-15 mix-blend-overlay" aria-hidden />
        <div className="relative max-w-3xl mx-auto px-6 py-20 lg:py-24">
          <div className="text-caption-md font-mono uppercase tracking-[0.1em] text-white/80 mb-4">Legal · {updated}</div>
          <h1 className="font-display text-white font-extrabold tracking-tight leading-[0.95]" style={{ fontSize: "clamp(48px, 8vw, 96px)" }}>
            {title}
          </h1>
        </div>
      </header>

      <main className="flex-1 px-6 py-16 lg:py-24">
        <article className="max-w-2xl mx-auto space-y-10 text-body-md text-[var(--body)] leading-[1.7]">
          {children}
        </article>
      </main>

      <Footer />
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-[28px] leading-[1.05] font-bold tracking-tight text-[var(--ink)] mb-3">
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
