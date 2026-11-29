import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Terminal, CheckCircle2, ArrowRight } from 'lucide-react';

export const LandingAiCopilot: React.FC = () => {
  return (
    <section id="ai-copilot" className="py-20 border-t border-[#1f293d]/60 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[350px] bg-gradient-to-r from-[#00F5A0]/10 via-[#00D2FF]/10 to-transparent rounded-full blur-[130px] pointer-events-none" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="rounded-3xl bg-[#0e1422] border border-[#1f293d] p-6 sm:p-10 lg:p-12 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Text */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00F5A0]/10 border border-[#00F5A0]/30 text-[#00F5A0] text-xs font-mono font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>NEXORA AI PILOT v2.0</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Meet FlowAI — Your Personal{' '}
              <span className="text-gradient-emerald-cyan">Career Co-Pilot</span>
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              Upload your GitHub, system architecture RFCs, or technical blog. FlowAI indexes
              your technical strengths and matches you automatically with engineering directors
              seeking your exact stack profile.
            </p>

            <div className="space-y-2.5 pt-1 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00F5A0]" />
                <span>Zero recruiter spam — direct calendar introductions</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00F5A0]" />
                <span>Uncapped salary & verified equity benchmarking</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00F5A0]" />
                <span>100% confidential talent matchmaking</span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-xl bg-[#00F5A0] hover:bg-[#00df90] text-[#0b0f17] font-bold text-xs flex items-center gap-2 transition-all shadow-glow-emerald"
              >
                <span>Activate FlowAI Matching</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Right Simulated Interactive Terminal */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#0b0f17] border border-[#1f293d] p-4 font-mono text-xs shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-[#1f293d] text-slate-500 text-[11px]">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-[#00F5A0]" />
                  <span className="text-slate-300">flowai-telemetry.sh</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                </div>
              </div>

              <div className="pt-3 space-y-2 text-[11.5px] leading-relaxed">
                <div className="text-slate-500">
                  <span className="text-[#00F5A0]">$</span> analyze-vector-profile --source=github
                </div>
                <div className="text-slate-400">
                  Indexing 48 repositories... <span className="text-[#00F5A0]">✓ 100%</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#111726] border border-[#1f293d] text-slate-300 space-y-1">
                  <div className="text-[10px] uppercase text-slate-500">Primary Core Match</div>
                  <div className="text-white font-bold text-xs">
                    Staff Distributed Systems / Rust
                  </div>
                  <div className="text-[#00F5A0] text-[10px]">
                    Top 0.8% Vector Calibrated Score
                  </div>
                </div>
                <div className="text-[#00D2FF]">
                  &gt; Found 12 matching VP Eng calendars with no screening friction.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
