import Link from "next/link";

const features = [
  {
    title: "AI Script Generation",
    description:
      "Describe your flow in plain English. Our LLM converts it into precise browser automation steps.",
    icon: "✨",
  },
  {
    title: "Realistic Browser Automation",
    description:
      "Stagehand + ghost-cursor execute your flow with natural mouse movements and realistic typing.",
    icon: "🖱️",
  },
  {
    title: "Cinematic Post-Processing",
    description:
      "Mac window frame, gradient background, smooth zoom animations, and motion blur — all automatic.",
    icon: "🎬",
  },
  {
    title: "One-Click Download",
    description:
      "Get a polished MP4 ready for landing pages, docs, or social media. Screen Studio quality, zero effort.",
    icon: "⬇️",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a12] text-white">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <div className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 via-indigo-500 to-blue-500 flex items-center justify-center font-heading font-bold text-sm shadow-[0_0_15px_rgba(99,102,241,0.5)] group-hover:shadow-[0_0_25px_rgba(99,102,241,0.7)] transition-all">
            DF
          </div>
          <span className="font-heading font-semibold text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/80">DemoFlow AI</span>
        </div>
        <Link
          href="/dashboard"
          className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-sm font-medium"
        >
          Dashboard
        </Link>
      </nav>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-sans font-medium mb-8 shadow-[0_0_20px_rgba(168,85,247,0.15)]">
          ✦ Cinematic Video Generation Agent
        </div>
        <h1 className="font-heading text-5xl md:text-7xl lg:text-8xl font-extrabold tracking-tight max-w-5xl leading-[1.1]">
          Cinematic demo videos,{" "}
          <span className="bg-gradient-to-r from-purple-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent">
            automatically
          </span>
        </h1>
        <p className="mt-8 font-sans text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed">
          Paste a URL, describe the user flow in plain English, and get a
          premium-quality demo video — Mac frame, dynamic zoom animations, cursor
          overlay, and motion blur. All local, completely automated.
        </p>
        <div className="mt-10 flex gap-4">
          <Link
            href="/dashboard"
            className="px-8 py-4 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-lg shadow-[0_0_30px_rgba(99,102,241,0.3)] hover:shadow-[0_0_40px_rgba(99,102,241,0.5)]"
          >
            Generate a Video
          </Link>
          <a
            href="#features"
            className="px-8 py-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all font-heading font-semibold text-lg hover:shadow-[0_0_30px_rgba(255,255,255,0.05)]"
          >
            See How It Works
          </a>
        </div>
      </section>

      {/* Sample Video Mockup */}
      <section className="px-6 py-16">
        <div className="max-w-5xl mx-auto">
          <div
            className="rounded-3xl p-4 md:p-8"
            style={{
              background:
                "radial-gradient(ellipse at top, rgba(99, 102, 241, 0.15) 0%, rgba(0,0,0,0) 70%)",
            }}
          >
            {/* Mac Window Frame Mockup */}
            <div
              className="rounded-2xl overflow-hidden border border-white/10 bg-[#0f0f13] group transition-all duration-700 hover:shadow-[0_40px_100px_rgba(0,0,0,0.8),0_0_80px_rgba(99,102,241,0.2)]"
              style={{
                boxShadow:
                  "0 30px 80px rgba(0,0,0,0.6), 0 0 40px rgba(99,102,241,0.1)",
              }}
            >
              {/* Title bar */}
              <div className="h-10 bg-white/[0.03] border-b border-white/5 flex items-center px-4 backdrop-blur-xl relative">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#FF5F57] shadow-sm shadow-[#FF5F57]/50" />
                  <div className="w-3 h-3 rounded-full bg-[#FEBC2E] shadow-sm shadow-[#FEBC2E]/50" />
                  <div className="w-3 h-3 rounded-full bg-[#28C840] shadow-sm shadow-[#28C840]/50" />
                </div>
                <span className="mx-auto text-xs font-mono text-zinc-500">
                  cinematic_demo_flow.mp4
                </span>
              </div>
              {/* Video placeholder */}
              <div className="aspect-video bg-black relative flex items-center justify-center overflow-hidden">
                {/* Simulated video content background */}
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-900 via-[#0a0a12] to-[#0a0a12]" />
                <div className="text-center relative z-10 animate-pulse">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 text-blue-400 mb-6 shadow-[0_0_40px_rgba(59,130,246,0.3)] border border-white/5">
                    <svg className="w-10 h-10 ml-1" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                  <h3 className="font-heading text-2xl font-bold text-white mb-2">Experience the Magic</h3>
                  <p className="font-sans text-zinc-400 text-sm">
                    Stunning outputs with automated smooth zooms
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-24">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-heading text-4xl md:text-5xl font-extrabold text-center mb-6 tracking-tight">
            How it works
          </h2>
          <p className="font-sans text-center text-lg text-zinc-400 mb-16 max-w-2xl mx-auto leading-relaxed">
            From natural language to cinematic video in four steps — no video
            editing skills required.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {features.map((f) => (
              <div
                key={f.title}
                className="p-8 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all hover:-translate-y-1 hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)] group"
              >
                <div className="text-4xl mb-6 bg-white/5 w-16 h-16 flex items-center justify-center rounded-xl border border-white/5 group-hover:scale-110 transition-transform">{f.icon}</div>
                <h3 className="font-heading text-xl font-bold mb-3">{f.title}</h3>
                <p className="font-sans text-zinc-400 text-base leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-32 text-center border-t border-white/5 bg-gradient-to-b from-[#05050A] to-[#0a0a14]">
        <h2 className="font-heading text-4xl md:text-5xl font-extrabold mb-6 tracking-tight">Ready to try it?</h2>
        <p className="font-sans text-lg text-zinc-400 mb-10 max-w-lg mx-auto leading-relaxed">
          Head to the dashboard, paste a URL and a flow description, and
          generate your first cinematic demo video in minutes.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex px-10 py-5 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:via-indigo-500 hover:to-blue-500 transition-all font-heading font-bold text-lg shadow-[0_0_40px_rgba(99,102,241,0.4)] hover:shadow-[0_0_60px_rgba(99,102,241,0.6)] hover:scale-105 active:scale-95"
        >
          Open Dashboard →
        </Link>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 border-t border-white/5 text-center font-sans text-zinc-500 text-sm bg-[#0a0a14]">
        DemoFlow AI — Cinematic Generation Engine
      </footer>
    </div>
  );
}
