import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-neutral-950 text-white selection:bg-blue-500/30">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 border-b border-white/5 bg-black/50 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-xl">L</div>
            <span className="text-xl font-bold tracking-tight">Liveblocks</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/login" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">Sign in</Link>
            <Link href="/register" className="bg-white text-black px-5 py-2 rounded-full text-sm font-bold hover:bg-neutral-200 transition-all active:scale-95 shadow-lg shadow-white/5">
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-40 pb-20 px-6 overflow-hidden">
        {/* Background Glows */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-blue-600/20 blur-[120px] -z-10 rounded-full" />
        <div className="absolute top-40 right-0 w-[400px] h-[400px] bg-purple-600/10 blur-[100px] -z-10 rounded-full" />

        <div className="max-w-5xl mx-auto text-center">

          <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-8 leading-[1.1]">
            The Infinite <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
              Computation Engine
            </span>
          </h1>

          <p className="text-xl text-neutral-400 max-w-2xl mx-auto mb-12 leading-relaxed">
            The ultimate hybrid of Google Docs, Excel, and Notion. A block-based system where every cell, chart, and text is recursively reactive.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/register" className="w-full sm:w-auto bg-white text-black px-8 py-4 rounded-2xl text-lg font-bold hover:bg-neutral-200 transition-all active:scale-95 shadow-xl">
              Start Building Now
            </Link>
            <Link href="/dashboard" className="w-full sm:w-auto bg-neutral-900 text-white px-8 py-4 rounded-2xl text-lg font-bold border border-white/10 hover:bg-neutral-800 transition-all active:scale-95">
              View Demo
            </Link>
          </div>
        </div>

        {/* Canvas Mockup */}
        <div className="max-w-6xl mx-auto mt-24 relative group">
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-transparent to-transparent z-10" />
          <div className="rounded-3xl border border-white/10 bg-neutral-900/50 backdrop-blur-sm p-4 overflow-hidden shadow-2xl transition-transform duration-700 group-hover:scale-[1.01]">
            <div className="flex items-center gap-2 mb-4 px-2">
              <div className="w-3 h-3 rounded-full bg-red-500/50" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/50" />
              <div className="w-3 h-3 rounded-full bg-green-500/50" />
            </div>
            <div className="grid grid-cols-12 gap-4 h-[500px]">
              <div className="col-span-8 bg-neutral-800/50 rounded-xl p-8 border border-white/5 relative">
                <div className="absolute top-4 right-4 flex -space-x-2">
                  <div className="w-8 h-8 rounded-full bg-blue-500 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold">JD</div>
                  <div className="w-8 h-8 rounded-full bg-purple-500 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold">AS</div>
                  <div className="w-8 h-8 rounded-full bg-pink-500 border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold">+2</div>
                </div>
                <h3 className="text-2xl font-bold mb-4">Project Roadmap.xlsx</h3>
                <div className="space-y-3">
                  <div className="h-4 w-3/4 bg-blue-500/20 rounded" />
                  <div className="h-4 w-1/2 bg-white/5 rounded" />
                  <div className="h-4 w-5/6 bg-white/5 rounded" />
                  <div className="mt-8 grid grid-cols-4 gap-2">
                    {[...Array(12)].map((_, i) => (
                      <div key={i} className="h-10 bg-neutral-700/30 rounded border border-white/5 flex items-center justify-center text-[10px] text-neutral-500">
                        {i === 5 ? "=SUM(A1:A5)" : ""}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="col-span-4 space-y-4">
                <div className="h-1/2 bg-neutral-800/50 rounded-xl border border-white/5 p-6">
                  <h4 className="text-sm font-medium text-neutral-500 mb-4 uppercase tracking-widest">Live Metrics</h4>
                  <div className="flex items-end gap-2 h-24">
                    <div className="w-full bg-blue-500/40 rounded-t h-1/2" />
                    <div className="w-full bg-blue-500/60 rounded-t h-3/4" />
                    <div className="w-full bg-blue-500 rounded-t h-full" />
                    <div className="w-full bg-blue-500/30 rounded-t h-1/3" />
                  </div>
                </div>
                <div className="h-[calc(50%-1rem)] bg-gradient-to-br from-purple-500/20 to-blue-500/20 rounded-xl border border-white/10 p-6 flex flex-col justify-center text-center">
                  <span className="text-3xl font-black mb-1">$42,920</span>
                  <span className="text-xs text-neutral-400">Total Monthly Revenue</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-32 px-6 max-w-7xl mx-auto">
        <div className="text-center mb-20">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">Designed for Performance</h2>
          <p className="text-neutral-400 max-w-2xl mx-auto">Built from the ground up to handle massive data sets and real-time computation across distributed teams.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[
            {
              title: "Spreadsheet Engine",
              desc: "Powerful formula parser supporting SUM, AVG, IF, and custom JS operations right inside blocks.",
              icon: "📊"
            },
            {
              title: "Real-Time Sync",
              desc: "Multiple users editing the same canvas with live cursors and conflict-free data resolution.",
              icon: "⚡"
            },
            {
              title: "Infinite Canvas",
              desc: "Zoom, pan, and drag anything anywhere. The world's first truly limitless workspace.",
              icon: "♾️"
            },
            {
              title: "Cross-Block Refs",
              desc: "Reference data from a table in your text block automatically. Reactive computation graph built-in.",
              icon: "🔗"
            },
            {
              title: "Version Timeline",
              desc: "Snapshot diffs allow you to restore previous states and see exactly who changed what, when.",
              icon: "⏳"
            },
            {
              title: "AI Integration",
              desc: "Intelligent blocks that can analyze your data, write code, or summarize long documents automatically.",
              icon: "🤖"
            }
          ].map((feature, i) => (
            <div key={i} className="p-8 rounded-3xl bg-neutral-900/50 border border-white/5 hover:border-white/20 transition-all group">
              <div className="text-3xl mb-6 grayscale group-hover:grayscale-0 transition-all duration-300">{feature.icon}</div>
              <h3 className="text-xl font-bold mb-4">{feature.title}</h3>
              <p className="text-neutral-500 leading-relaxed text-sm">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-40 px-6">
        <div className="max-w-4xl mx-auto rounded-[3rem] bg-gradient-to-tr from-blue-600 to-purple-600 p-12 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2" />
          <h2 className="text-4xl md:text-5xl font-black mb-8">Ready to transform your <br /> workflow?</h2>
          <Link href="/register" className="inline-block bg-white text-black px-12 py-5 rounded-2xl text-xl font-black hover:scale-105 transition-transform shadow-2xl">
            Create Your First Canvas
          </Link>
          <p className="mt-8 text-white/60 font-medium">No credit card required. Free forever for individuals.</p>
        </div>
      </section>

      <footer className="py-12 border-t border-white/5 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:row items-center justify-between gap-6">
          <div className="flex items-center gap-2 opacity-50">
            <div className="w-6 h-6 rounded bg-white flex items-center justify-center text-black font-bold text-xs">L</div>
            <span className="text-sm font-bold tracking-tight">Liveblocks</span>
          </div>
          <p className="text-neutral-600 text-sm">© 2026 Liveblocks. All rights reserved.</p>
          <div className="flex gap-6 text-neutral-500 text-sm">
            <a href="#" className="hover:text-white transition-colors">Twitter</a>
            <a href="#" className="hover:text-white transition-colors">GitHub</a>
            <a href="#" className="hover:text-white transition-colors">Privacy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}