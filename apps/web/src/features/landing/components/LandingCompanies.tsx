import React from 'react';
import { Link } from 'react-router-dom';
import { PARTNER_COMPANIES } from '../data/landingData';
import { ShieldCheck, Star, ArrowRight } from 'lucide-react';

export const LandingCompanies: React.FC = () => {
  return (
    <section id="companies" className="py-16 border-t border-[#1f293d]/60 bg-[#070a10]/50 relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#00F5A0] mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>DIRECT EXECUTIVE ACCESS</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Top Tier Partner Companies
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Hire directly through verified engineering leadership teams without third-party screening.
            </p>
          </div>

          <Link
            to="/register"
            className="text-xs font-semibold text-[#00F5A0] hover:text-[#00df90] inline-flex items-center gap-1.5"
          >
            <span>View all 500+ partners</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Companies Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PARTNER_COMPANIES.map((company) => (
            <div
              key={company.id}
              className="p-4 rounded-2xl bg-[#111726]/70 border border-[#1f293d] hover:border-[#00F5A0]/40 transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl ${company.logoBg} flex items-center justify-center font-bold text-white text-sm shadow-md`}
                    >
                      {company.logoLetter}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{company.name}</h3>
                      <div className="flex items-center gap-1 text-[10px] text-amber-400">
                        <Star className="w-2.5 h-2.5 fill-current" />
                        <span className="font-mono">{company.rating}</span>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#00F5A0]/10 text-[#00F5A0] border border-[#00F5A0]/20">
                    {company.openRoles} roles
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                  {company.tagline}
                </p>
              </div>

              <div className="pt-2 border-t border-[#1f293d]/60">
                <div className="text-[10px] font-mono uppercase text-slate-500 mb-1">
                  Active Req
                </div>
                <div className="text-xs font-semibold text-slate-200 truncate">
                  {company.featuredRole}
                </div>
                <Link
                  to="/register"
                  className="mt-2 text-xs font-bold text-[#00F5A0] hover:text-[#00df90] inline-flex items-center gap-1"
                >
                  <span>Apply with profile</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
