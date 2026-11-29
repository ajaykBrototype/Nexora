import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock } from 'lucide-react';

export const LandingFooter: React.FC = () => {
  return (
    <footer className="border-t border-[#1f293d] bg-[#070a10] py-12 text-slate-400 text-xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Col 1: Brand Info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#00F5A0] to-[#00D2FF] p-[1px] flex items-center justify-center">
                <div className="w-full h-full bg-[#0b0f17] rounded-[6px] flex items-center justify-center">
                  <span className="font-extrabold text-[#00F5A0] text-xs">N</span>
                </div>
              </div>
              <span className="text-sm font-bold tracking-tight text-white flex items-center">
                Nexora <span className="text-[#00F5A0] ml-1 font-mono text-[9px]">.os</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Where elite software architects command their craft. Next-gen talent exchange pairing zero-latency vetting telemetry with direct executive access.
            </p>
            <div className="flex items-center gap-2 pt-1 text-[10px] text-slate-500">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#00F5A0]" /> SOC-2
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#00D2FF]" /> 256-bit TLS
              </span>
            </div>
          </div>

          {/* Col 2: For Candidates */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase font-mono text-white tracking-wider">
              For Candidates
            </h4>
            <ul className="space-y-1.5 text-[11px]">
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Explore Openings
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Salary Benchmark Tool
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Vector Profile Indexer
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Staff+ Interview Radar
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: For Hiring Teams */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase font-mono text-white tracking-wider">
              For Hiring Teams
            </h4>
            <ul className="space-y-1.5 text-[11px]">
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Direct Executive Intake
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Guaranteed 14h SLA
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Pre-Vetted Code Topology
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Enterprise Talent API
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Platform & Security */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase font-mono text-white tracking-wider">
              Platform
            </h4>
            <ul className="space-y-1.5 text-[11px]">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Talent Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Create Verified Account
                </Link>
              </li>
              <li>
                <a href="#ai-copilot" className="hover:text-white transition-colors">
                  FlowAI Engine v2.0
                </a>
              </li>
              <li>
                <span className="text-slate-500">Security Architecture</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-[#1f293d]/60 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-3">
          <p>© {new Date().getFullYear()} Nexora Technologies Inc. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span className="hover:text-slate-400 cursor-pointer">Privacy Policy</span>
            <span>•</span>
            <span className="hover:text-slate-400 cursor-pointer">Terms of Service</span>
            <span>•</span>
            <span className="hover:text-slate-400 cursor-pointer">Security Center</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
