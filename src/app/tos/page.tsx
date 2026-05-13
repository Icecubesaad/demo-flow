import Link from "next/link";

export const metadata = {
  title: "Terms of Service — DemoFlow AI",
  description: "Terms of Service for DemoFlow AI.",
};

export default function TosPage() {
  return (
    <div className="min-h-screen flex flex-col text-white" style={{ backgroundColor: 'var(--canvas)' }}>
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4" style={{ backgroundColor: 'var(--canvas)', borderBottom: '1px solid var(--hairline)' }}>
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-heading font-bold text-sm" style={{ backgroundColor: 'var(--surface-card)', border: '1px solid var(--hairline)' }}>
            DF
          </div>
          <span className="font-heading font-semibold text-lg tracking-tight" style={{ color: 'var(--on-dark)' }}>
            DemoFlow AI
          </span>
        </Link>
      </nav>

      <main className="flex-1 px-6 py-16">
        <div className="max-w-2xl mx-auto prose prose-invert prose-zinc">
          <h1 className="font-heading text-3xl font-extrabold mb-8" style={{ color: 'var(--on-dark)' }}>Terms of Service</h1>
          <p className="text-sm mb-8" style={{ color: 'var(--mute)' }}>Last updated: April 2026</p>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>1. Acceptable Use</h2>
            <p className="leading-relaxed mb-3" style={{ color: 'var(--on-dark)' }}>
              You may not use DemoFlow to automate illegal activities, scrape data in violation of a site&apos;s Terms of Service,
              target sites with malware, or log into accounts that do not belong to you without explicit permission.
            </p>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              You are responsible for what you submit. Do not submit URLs or descriptions that instruct our system to perform
              harmful, deceptive, or illegal actions.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>2. Account Responsibility</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              You are responsible for maintaining the security of your account credentials. You are responsible for all activity
              that occurs under your account.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>3. Refund Policy</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              We do not offer refunds for partially-used billing periods. You may cancel your subscription at any time;
              you will retain access until the end of your current billing period. Unused subscriptions can be cancelled anytime.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>4. Service Availability</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              DemoFlow is provided on a best-effort basis. We do not guarantee an SLA on the free tier.
              Paid tiers include priority processing, but we do not guarantee 100% uptime.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>5. Intellectual Property</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              You own the videos you generate. DemoFlow does not claim any rights to your generated content.
              We may use anonymized usage statistics to improve the service.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>6. Liability Disclaimer</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              DemoFlow is provided &quot;as is&quot; without warranties of any kind. In no event shall DemoFlow be liable
              for any indirect, incidental, or consequential damages arising from your use of the service.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>7. Governing Law</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              These Terms shall be governed by and construed in accordance with the laws of Pakistan.
              Any disputes shall be resolved in the courts of Pakistan.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>8. Changes to Terms</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              We may update these Terms from time to time. Continued use of the service after changes constitutes
              acceptance of the new Terms.
            </p>
          </section>
        </div>
      </main>

      <footer className="px-6 py-8 text-center text-sm" style={{ borderTop: '1px solid var(--hairline)', color: 'var(--mute)' }}>
        <Link href="/" className="hover:underline" style={{ color: 'var(--mute)' }}>← Back to home</Link>
      </footer>
    </div>
  );
}
