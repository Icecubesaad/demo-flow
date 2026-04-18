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
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center font-bold text-sm">
            DF
          </div>
          <span className="font-semibold text-lg">DemoFlow AI</span>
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
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs font-medium mb-6">
          ✦ PoC — Local Only
        </div>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight max-w-4xl leading-tight">
          Cinematic demo videos,{" "}
          <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            automatically
          </span>
        </h1>
        <p className="mt-6 text-lg md:text-xl text-zinc-400 max-w-2xl leading-relaxed">
          Paste a URL, describe the user flow in plain English, and get a
          Screen Studio-quality demo video — Mac frame, zoom animations, cursor
          overlay, motion blur. All local, all automatic.
        </p>
        <div className="mt-10 flex gap-4">
          <Link
            href="/dashboard"
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 transition-all font-semibold text-base shadow-lg shadow-purple-500/25"
          >
            Generate a Video
          </Link>
          <a
            href="#features"
            className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all font-medium text-base"
          >
            See How It Works
          </a>
        </div>
      </section>

      {/* Sample Video Mockup */}
      <section className="px-6 py-16">
        <div className="max-w-5xl mx-auto">
          <div
            className="rounded-2xl p-8 md:p-12"
            style={{
              background:
                "radial-gradient(ellipse at center, #2D1B69 0%, #1a1a2e 50%, #0f0f1a 100%)",
            }}
          >
            {/* Mac Window Frame Mockup */}
            <div
              className="rounded-xl overflow-hidden"
              style={{
                boxShadow:
                  "0 25px 80px rgba(0,0,0,0.5), 0 10px 30px rgba(0,0,0,0.3)",
              }}
            >
              {/* Title bar */}
              <div className="h-10 bg-[#2D2D2D] flex items-center px-4">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#FF5F57]" />
                  <div className="w-3 h-3 rounded-full bg-[#FEBC2E]" />
                  <div className="w-3 h-3 rounded-full bg-[#28C840]" />
                </div>
                <span className="mx-auto text-xs text-zinc-500">
                  demo-video.mp4
                </span>
              </div>
              {/* Video placeholder */}
              <div className="aspect-video bg-[#1a1a2e] flex items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl mb-4">🎥</div>
                  <p className="text-zinc-500 text-sm">
                    Sample demo video will appear here
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-4">
            How it works
          </h2>
          <p className="text-center text-zinc-400 mb-12 max-w-xl mx-auto">
            From natural language to cinematic video in four steps — no video
            editing skills required.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((f) => (
              <div
                key={f.title}
                className="p-6 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-colors"
              >
                <div className="text-3xl mb-3">{f.icon}</div>
                <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-20 text-center border-t border-white/10">
        <h2 className="text-3xl font-bold mb-4">Ready to try it?</h2>
        <p className="text-zinc-400 mb-8 max-w-md mx-auto">
          Head to the dashboard, paste a URL and a flow description, and
          generate your first cinematic demo video.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 transition-all font-semibold shadow-lg shadow-purple-500/25"
        >
          Open Dashboard →
        </Link>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 border-t border-white/10 text-center text-zinc-500 text-sm">
        DemoFlow AI — Local Proof-of-Concept
      </footer>
    </div>
  );
}
