import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — DemoFlow AI",
  description: "Privacy Policy for DemoFlow AI.",
};

export default function PrivacyPage() {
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
        <div className="max-w-2xl mx-auto">
          <h1 className="font-heading text-3xl font-extrabold mb-8" style={{ color: 'var(--on-dark)' }}>Privacy Policy</h1>
          <p className="text-sm mb-8" style={{ color: 'var(--mute)' }}>Last updated: April 2026</p>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>Data We Collect</h2>
            <ul className="list-disc list-inside leading-relaxed space-y-2" style={{ color: 'var(--on-dark)' }}>
              <li><strong>Email address</strong> — for account creation and notifications.</li>
              <li><strong>URLs and descriptions</strong> — submitted to generate demo videos.</li>
              <li><strong>IP addresses</strong> — for rate limiting and abuse prevention.</li>
              <li><strong>Usage counts</strong> — videos generated, subscription tier.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>Third Parties</h2>
            <p className="leading-relaxed mb-3" style={{ color: 'var(--on-dark)' }}>
              We use the following third-party services to operate DemoFlow:
            </p>
            <ul className="list-disc list-inside leading-relaxed space-y-2" style={{ color: 'var(--on-dark)' }}>
              <li><strong>Supabase</strong> — authentication and database.</li>
              <li><strong>Cloudflare</strong> — DNS, CDN, and security.</li>
              <li><strong>Whop</strong> — payments and subscription management.</li>
              <li><strong>Mailtrap</strong> — transactional email delivery.</li>
              <li><strong>OpenAI / OpenRouter</strong> — script generation via LLMs.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>Data Retention</h2>
            <ul className="list-disc list-inside leading-relaxed space-y-2" style={{ color: 'var(--on-dark)' }}>
              <li>Videos are retained for <strong>30 days</strong> after generation.</li>
              <li>Job metadata is retained indefinitely or until you delete your account.</li>
              <li>Auth session cookies expire when you log out or after the browser session ends.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>User Rights</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              You may request an export of your data or deletion of your account at any time by emailing{" "}
              <a href="mailto:hello@demoflow.app" className="hover:underline" style={{ color: 'var(--mute)' }}>hello@demoflow.app</a>.
              We will process deletion requests within 30 days.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>Cookies</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              We use cookies strictly for authentication sessions. No tracking or advertising cookies are used.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3" style={{ color: 'var(--on-dark)' }}>Contact</h2>
            <p className="leading-relaxed" style={{ color: 'var(--on-dark)' }}>
              For privacy-related questions, contact us at{" "}
              <a href="mailto:hello@demoflow.app" className="hover:underline" style={{ color: 'var(--mute)' }}>hello@demoflow.app</a>.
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
