import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — DemoFlow AI",
  description: "Privacy Policy for DemoFlow AI.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a12] text-white">
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0a0a12]/80 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 via-indigo-500 to-blue-500 flex items-center justify-center font-heading font-bold text-sm shadow-[0_0_15px_rgba(99,102,241,0.5)]">
            DF
          </div>
          <span className="font-heading font-semibold text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/80">
            DemoFlow AI
          </span>
        </Link>
      </nav>

      <main className="flex-1 px-6 py-16">
        <div className="max-w-2xl mx-auto">
          <h1 className="font-heading text-3xl font-extrabold mb-8">Privacy Policy</h1>
          <p className="text-zinc-400 text-sm mb-8">Last updated: April 2026</p>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3">Data We Collect</h2>
            <ul className="list-disc list-inside text-zinc-300 leading-relaxed space-y-2">
              <li><strong className="text-white">Email address</strong> — for account creation and notifications.</li>
              <li><strong className="text-white">URLs and descriptions</strong> — submitted to generate demo videos.</li>
              <li><strong className="text-white">IP addresses</strong> — for rate limiting and abuse prevention.</li>
              <li><strong className="text-white">Usage counts</strong> — videos generated, subscription tier.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3">Third Parties</h2>
            <p className="text-zinc-300 leading-relaxed mb-3">
              We use the following third-party services to operate DemoFlow:
            </p>
            <ul className="list-disc list-inside text-zinc-300 leading-relaxed space-y-2">
              <li><strong className="text-white">Supabase</strong> — authentication and database.</li>
              <li><strong className="text-white">Cloudflare</strong> — DNS, CDN, and security.</li>
              <li><strong className="text-white">Whop</strong> — payments and subscription management.</li>
              <li><strong className="text-white">Mailtrap</strong> — transactional email delivery.</li>
              <li><strong className="text-white">OpenAI / OpenRouter</strong> — script generation via LLMs.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3">Data Retention</h2>
            <ul className="list-disc list-inside text-zinc-300 leading-relaxed space-y-2">
              <li>Videos are retained for <strong className="text-white">30 days</strong> after generation.</li>
              <li>Job metadata is retained indefinitely or until you delete your account.</li>
              <li>Auth session cookies expire when you log out or after the browser session ends.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3">User Rights</h2>
            <p className="text-zinc-300 leading-relaxed">
              You may request an export of your data or deletion of your account at any time by emailing{" "}
              <a href="mailto:hello@demoflow.app" className="text-purple-400 hover:text-purple-300">hello@demoflow.app</a>.
              We will process deletion requests within 30 days.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3">Cookies</h2>
            <p className="text-zinc-300 leading-relaxed">
              We use cookies strictly for authentication sessions. No tracking or advertising cookies are used.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="font-heading text-xl font-bold mb-3">Contact</h2>
            <p className="text-zinc-300 leading-relaxed">
              For privacy-related questions, contact us at{" "}
              <a href="mailto:hello@demoflow.app" className="text-purple-400 hover:text-purple-300">hello@demoflow.app</a>.
            </p>
          </section>
        </div>
      </main>

      <footer className="px-6 py-8 border-t border-white/5 text-center text-sm text-zinc-500 bg-[#0a0a14]">
        <Link href="/" className="hover:text-white transition-colors">← Back to home</Link>
      </footer>
    </div>
  );
}
