import React from 'react';
import { Link } from 'react-router-dom';
import { VERIFIED_OPENINGS } from '../data/landingData';
import { MapPin, ArrowRight, Zap, CheckCircle2 } from 'lucide-react';

export const LandingOpenings: React.FC = () => {
  return (
    <section id="explore-roles" className="py-16 border-t border-[#1f293d]/60 relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#00F5A0] mb-2">
              <Zap className="w-3.5 h-3.5" />
              <span>REAL-TIME DISPATCH</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Latest Verified Openings
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Guaranteed 14-hour response SLA from hiring engineering directors.
            </p>
          </div>

          <Link
            to="/register"
            className="text-xs font-semibold text-[#00F5A0] hover:text-[#00df90] inline-flex items-center gap-1.5"
          >
            <span>View all 1,200+ active roles</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Roles List */}
        <div className="space-y-3">
          {VERIFIED_OPENINGS.map((role) => (
            <div
              key={role.id}
              className="p-4 sm:p-5 rounded-2xl bg-[#111726]/80 border border-[#1f293d] hover:border-[#00F5A0]/50 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 group"
            >
              {/* Left Info */}
              <div className="flex items-start sm:items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-xl ${role.logoBg} flex items-center justify-center font-bold text-white text-base shadow-lg shrink-0`}
                >
                  {role.logoLetter}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-white group-hover:text-[#00F5A0] transition-colors">
                      {role.title}
                    </h3>
                    {role.isVerified && (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-[#00F5A0]/10 text-[#00F5A0] border border-[#00F5A0]/30">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        VERIFIED
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">{role.company}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-500" />
                      {role.location}
                    </span>
                    <span>•</span>
                    <span className="font-mono text-[#00D2FF] font-semibold">
                      {role.salary}
                    </span>
                  </div>

                  {/* Tech stack tags */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {role.tags.map((tag: string) => (
                      <span
                        key={tag}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0b0f17] border border-[#1f293d] text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right CTA */}
              <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#1f293d]/60">
                <span className="text-[10.5px] font-mono text-slate-500">
                  Posted {role.postedAt}
                </span>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-[#00F5A0] hover:bg-[#00df90] text-[#0b0f17] font-bold text-xs flex items-center gap-1.5 transition-all shadow-glow-emerald"
                >
                  <span>Quick Apply</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
