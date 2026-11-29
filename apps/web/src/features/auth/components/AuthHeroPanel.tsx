import React from 'react';
import { Badge } from '@/components/ui/Badge';
import {
  Code2,
  DollarSign,
  Cpu,
  ShieldCheck,
  Star,
  CheckCircle2,
  Lock,
} from 'lucide-react';

export interface AuthHeroPanelProps {
  variant?: 'login' | 'register' | 'verify' | 'recovery';
}

export const AuthHeroPanel: React.FC<AuthHeroPanelProps> = ({ variant = 'register' }) => {
  const isLogin = variant === 'login';

  return (
    <div className="flex flex-col justify-between h-full p-6 lg:p-8 xl:p-10 text-slate-100 relative overflow-hidden select-none">
      {/* Background radial ambient glows */}
      <div className="absolute -top-32 -left-32 w-80 h-80 bg-[#00F5A0]/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute top-1/2 -left-20 w-72 h-72 bg-[#00D2FF]/8 rounded-full blur-[110px] pointer-events-none" />

      {/* Top & Middle Section */}
      <div className="relative z-10 space-y-4 xl:space-y-5 max-w-xl">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#00F5A0] to-[#00D2FF] p-[1.5px] flex items-center justify-center shadow-glow-emerald">
            <div className="w-full h-full bg-[#0b0f17] rounded-[7px] flex items-center justify-center">
              <span className="font-extrabold text-[#00F5A0] text-sm tracking-tighter">N</span>
            </div>
          </div>
          <span className="text-lg font-bold tracking-tight text-white flex items-center">
            Nexora <span className="text-[#00F5A0] ml-1 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#00F5A0]/10 border border-[#00F5A0]/20">.os</span>
          </span>
        </div>

        {/* Pill Tag */}
        <div>
          {isLogin ? (
            <Badge variant="emerald" className="py-0.5 text-[10px]">NEXT-GEN ENGINEERING TALENT EXCHANGE</Badge>
          ) : (
            <Badge variant="emerald" className="py-0.5 text-[10px]">JOIN THE ELITE ENGINEERING NETWORK</Badge>
          )}
        </div>

        {/* Main Headline */}
        <h1 className="text-3xl xl:text-4xl 2xl:text-5xl font-extrabold tracking-tight leading-[1.12] text-white">
          {isLogin ? (
            <>
              Where elite software architects{' '}
              <span className="text-gradient-emerald-cyan">command their craft</span>.
            </>
          ) : (
            <>
              High-velocity matching for{' '}
              <span className="text-gradient-emerald-cyan">tier-1 tech talent</span>.
            </>
          )}
        </h1>

        {/* Subtitle */}
        <p className="text-slate-400 text-xs xl:text-sm leading-relaxed">
          {isLogin
            ? 'Bypass noise, algorithmic filters, and agency gatekeepers. Direct real-time signal matching Staff, Principal, and Founding Engineers with top decile technology labs.'
            : 'Skip bureaucratic legacy funnels. Nexora pairs zero-latency vetting telemetry with direct access to decision-making engineering directors.'}
        </p>

        {/* Feature Cards Grid */}
        {isLogin ? (
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="p-3 rounded-xl bg-[#111726]/80 border border-[#1f293d] space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center text-[#00F5A0]">
                <Cpu className="w-3.5 h-3.5" />
              </div>
              <h4 className="text-xs font-semibold text-white">Staff+ Lead Direct</h4>
              <p className="text-[10px] text-slate-400 leading-snug line-clamp-3">
                Direct conversation with VP Eng and CTO teams without screening friction.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#111726]/80 border border-[#1f293d] space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-[#00D2FF]/10 border border-[#00D2FF]/20 flex items-center justify-center text-[#00D2FF]">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
              <h4 className="text-xs font-semibold text-white">True Comp Clarity</h4>
              <p className="text-[10px] text-slate-400 leading-snug line-clamp-3">
                Uncapped equity bands, tier-1 sign-ons, and verified programmatic wage brackets.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#111726]/80 border border-[#1f293d] space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center text-[#00F5A0]">
                <Code2 className="w-3.5 h-3.5" />
              </div>
              <h4 className="text-xs font-semibold text-white">AI Stack Pairing</h4>
              <p className="text-[10px] text-slate-400 leading-snug line-clamp-3">
                Deep vector scoring across past PRs, architectural RFCs, and repo topology.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-[#111726]/80 border border-[#1f293d] space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center text-[#00F5A0]">
                  <Code2 className="w-3 h-3" />
                </div>
                <h4 className="text-xs font-semibold text-white">For Candidates</h4>
              </div>
              <p className="text-[10.5px] text-slate-400 leading-tight">
                Skip ATS black holes, negotiate with verified market data, and get direct introductions to engineering directors without recruiter walls.
              </p>
              <div className="flex items-center gap-1.5 text-[10px] text-[#00F5A0] font-medium pt-0.5">
                <CheckCircle2 className="w-3 h-3" />
                <span>100% Verified Telemetry</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#111726]/80 border border-[#1f293d] space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#00D2FF]/10 border border-[#00D2FF]/20 flex items-center justify-center text-[#00D2FF]">
                  <Cpu className="w-3 h-3" />
                </div>
                <h4 className="text-xs font-semibold text-white">For Hiring Teams</h4>
              </div>
              <p className="text-[10.5px] text-slate-400 leading-tight">
                Hire top 1% vetted distributed systems, AI/ML, and tech leads with guaranteed 14-hour first contact and calibrated code benchmarks.
              </p>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-300 font-medium pt-0.5">
                <ShieldCheck className="w-3 h-3 text-[#00D2FF]" />
                <span>Avg 14h Response SLA</span>
              </div>
            </div>
          </div>
        )}

        {/* Testimonial Quote (shown in Login variant as seen in design) */}
        {isLogin && (
          <div className="p-3 rounded-xl bg-[#111726]/60 border border-[#1f293d] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-800 border border-[#2b374e] overflow-hidden shrink-0 flex items-center justify-center text-slate-400 font-bold text-xs">
              ER
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center text-[#00F5A0] gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-2.5 h-2.5 fill-current" />
                  ))}
                </div>
                <span className="text-[9px] text-slate-400 font-mono">100% Verified Match</span>
              </div>
              <p className="text-[11px] text-slate-300 italic leading-snug">
                “Nexora matched me with my Staff role at Stripe in under 10 days. Zero spam, transparent comp, pure signal.”
              </p>
              <p className="text-[10px] text-slate-400">
                <span className="text-slate-200 font-medium">Elena Rostova</span> • Staff Infrastructure Engineer (ex-Datadog)
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Telemetry & Trust Badges */}
      <div className="relative z-10 pt-3 space-y-3">
        {/* Statistics Bar */}
        <div className="flex items-center gap-6 border-t border-[#1f293d]/80 pt-3">
          <div>
            <div className="text-xl font-bold tracking-tight text-[#00F5A0]">
              {isLogin ? '50,000+' : '$245k'}
            </div>
            <div className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">
              {isLogin ? 'VERIFIED REQUISITIONS' : 'MEDIAN STAFF OFFER'}
            </div>
          </div>

          <div className="h-6 w-[1px] bg-[#1f293d]" />

          <div>
            <div className="text-xl font-bold tracking-tight text-white">
              {isLogin ? '98.4%' : '94.8%'}
            </div>
            <div className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">
              {isLogin ? 'MATCH ACCURACY RATE' : 'INTERVIEW-TO-OFFER'}
            </div>
          </div>

          <div className="h-6 w-[1px] bg-[#1f293d]" />

          <div>
            <div className="text-xl font-bold tracking-tight text-white">
              {isLogin ? '< 14 Days' : '4.2d'}
            </div>
            <div className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400">
              {isLogin ? 'MEDIAN OFFER VELOCITY' : 'TIME-TO-HIRE'}
            </div>
          </div>
        </div>

        {/* Company Ticker & Compliance */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-slate-400">
            <span className="text-[9px] uppercase font-mono tracking-wider text-slate-500">
              TEAMS HIRING NOW
            </span>
            <span className="text-slate-300 font-medium text-[11px]">Stripe</span>
            <span className="text-slate-300 font-medium text-[11px]">Linear</span>
            <span className="text-slate-300 font-medium text-[11px]">Datadog</span>
            <span className="text-slate-300 font-medium text-[11px]">Figma</span>
            <span className="text-slate-300 font-medium text-[11px]">Anthropic</span>
          </div>

          <div className="flex items-center gap-3 text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#00F5A0]" />
              SOC-2 Type II
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#00D2FF]" />
              256-bit TLS
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#00F5A0]" />
              Zero Spam
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
