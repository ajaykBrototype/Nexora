import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Briefcase,
  ChevronDown,
  ArrowRight,
  Upload,
  Clock,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';

export const LandingHero: React.FC = () => {
  const [jobTitle, setJobTitle] = useState('');
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState('');

  return (
    <section className="relative overflow-hidden pt-8 pb-16 lg:pt-14 lg:pb-24">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-[#00F5A0]/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/3 left-10 w-96 h-96 bg-[#00D2FF]/5 rounded-full blur-[130px] pointer-events-none" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* ================= LEFT COLUMN: HEADLINE & SEARCH CONSOLE ================= */}
          <div className="lg:col-span-6 space-y-6">
            {/* Main Title */}
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-white leading-[1.08]">
              Discover{' '}
              <span className="text-[#00F5A0]">50,000+</span>
              <br />
              career opportunities
              <br />
              worldwide
            </h1>

            {/* Subtitle */}
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-lg">
              Find your dream job anywhere in the world. Remote, hybrid, or on-site positions available for professionals at all career stages.
            </p>

            {/* ================= SEARCH FORM CONTAINER ================= */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#111726]/90 border border-[#1f293d] shadow-2xl backdrop-blur-xl space-y-3.5">
              {/* Field 1: Job Title */}
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Job title or keyword"
                  className="w-full bg-[#0b0f17] border border-[#1f293d] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00F5A0]/60 transition-colors"
                />
              </div>

              {/* Row: Location & Job Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Location */}
                <div className="relative flex items-center">
                  <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Location"
                    className="w-full bg-[#0b0f17] border border-[#1f293d] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00F5A0]/60 transition-colors"
                  />
                </div>

                {/* Job Type Dropdown */}
                <div className="relative flex items-center">
                  <Briefcase className="w-4 h-4 text-slate-500 absolute left-3.5 pointer-events-none" />
                  <select
                    value={jobType}
                    onChange={(e) => setJobType(e.target.value)}
                    className="w-full bg-[#0b0f17] border border-[#1f293d] rounded-xl pl-10 pr-8 py-2.5 text-xs text-slate-300 focus:outline-none focus:border-[#00F5A0]/60 transition-colors appearance-none cursor-pointer"
                  >
                    <option value="">Job Type</option>
                    <option value="full-time">Full-time</option>
                    <option value="contract">Contract</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 pointer-events-none" />
                </div>
              </div>

              {/* Popular Tags */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-slate-400">
                <span className="font-mono text-[10.5px] text-slate-500 mr-1">Popular:</span>
                {['Remote', 'Full-time', 'Developer', 'Design', 'Marketing'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setJobTitle(tag)}
                    className="px-2.5 py-0.5 rounded-full bg-[#0b0f17] border border-[#1f293d] text-slate-300 hover:border-[#00F5A0]/50 hover:text-white transition-colors text-[10.5px]"
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {/* Action Buttons Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                <div className="sm:col-span-7">
                  <Link
                    to={`/candidate/dashboard?${new URLSearchParams({
                      ...(jobTitle.trim() ? { search: jobTitle.trim() } : {}),
                      ...(location.trim() ? { location: location.trim() } : {}),
                      ...(jobType && jobType !== 'Job Type'
                        ? {
                            employmentType: jobType
                              .toUpperCase()
                              .replace(/[\s-]+/g, '_'),
                          }
                        : {}),
                    }).toString()}`}
                    className="w-full h-10 flex items-center justify-center gap-2 rounded-xl bg-[#00F5A0] hover:bg-[#00df90] text-[#0b0f17] font-bold text-xs transition-all shadow-glow-emerald"
                  >
                    <span>Search Jobs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="sm:col-span-5">
                  <Link
                    to="/register"
                    className="w-full h-10 flex items-center justify-center gap-1.5 rounded-xl bg-[#0b0f17] hover:bg-[#151c2c] border border-[#1f293d] hover:border-slate-600 text-slate-200 font-medium text-xs transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#00F5A0]" />
                    <span>Upload Resume</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* ================= RIGHT COLUMN: ORBITAL ANIMATION TALENT RADAR ================= */}
          <div className="lg:col-span-6 relative flex items-center justify-center min-h-[500px] sm:min-h-[560px]">
            {/* Center Outer Orbit Arena */}
            <div className="relative w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] flex items-center justify-center">
              {/* Outer Dashed Orbit Track */}
              <div className="absolute inset-0 rounded-full border border-dashed border-[#1f293d]/80 pointer-events-none" />

              {/* Inner Orbit Track */}
              <div className="absolute inset-16 sm:inset-20 rounded-full border border-dashed border-[#1f293d]/50 pointer-events-none" />

              {/* Static Orbit Radar Indicator Dots */}
              <div className="absolute top-[38%] -left-1 w-2.5 h-2.5 rounded-full bg-[#00F5A0] shadow-[0_0_12px_#00F5A0] animate-ping opacity-75 pointer-events-none" />
              <div className="absolute bottom-[24%] -right-1 w-2.5 h-2.5 rounded-full bg-[#00D2FF] shadow-[0_0_12px_#00D2FF] pointer-events-none" />

              {/* ================= CENTER MATCH PILL (Stationary) ================= */}
              <div className="absolute z-30 px-3.5 py-2 rounded-xl bg-[#111726]/95 border border-[#1f293d] shadow-2xl backdrop-blur-md flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#00F5A0]" />
                  <span className="text-[11px] font-bold text-white">Job Match</span>
                </div>
                <div className="w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="w-[94%] h-full bg-[#00F5A0] rounded-full" />
                </div>
                <span className="text-[10px] font-mono text-[#00F5A0]">94% Match Rate</span>
              </div>

              {/* ================= REVOLVING ORBIT CONTAINER (Cards Orbit Around Center) ================= */}
              <div className="absolute inset-0 rounded-full animate-orbit-slow hover-pause-orbit">
                {/* Orbital Glowing Satellite Dots on track */}
                <div className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 rounded-full bg-[#00F5A0] shadow-[0_0_14px_#00F5A0]" />
                <div className="absolute bottom-8 right-16 w-2.5 h-2.5 rounded-full bg-[#00D2FF] shadow-[0_0_10px_#00D2FF]" />

                {/* ===== SATELLITE 1: Software Developer (Top Position at 0 deg) ===== */}
                <div className="absolute top-[-24px] left-1/2 -translate-x-1/2 z-20">
                  <div className="animate-orbit-reverse">
                    <div className="w-52 sm:w-56 p-3 sm:p-3.5 rounded-2xl bg-[#111726]/95 border border-[#1f293d] shadow-2xl backdrop-blur-md space-y-2 hover:border-[#00F5A0]/60 transition-all hover:scale-105 duration-200 cursor-pointer">
                      <div className="flex items-center justify-between">
                        <div className="w-6 h-6 rounded-md bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center font-bold text-[#00F5A0] text-[11px]">
                          G
                        </div>
                        <span className="text-[9px] font-mono text-[#00F5A0] px-2 py-0.5 rounded-full bg-[#00F5A0]/10 border border-[#00F5A0]/20">
                          Remote
                        </span>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Software Developer</h4>
                        <p className="text-[10px] text-slate-400">Ganta Venkata Kousik</p>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-[#1f293d]/80 text-[10px]">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Clock className="w-2.5 h-2.5" /> Full Time
                        </span>
                        <span className="font-mono font-bold text-[#00F5A0]">$120K - $140K</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ===== SATELLITE 2: UX Designer (Bottom Right Position at ~120 deg) ===== */}
                <div className="absolute bottom-6 right-[-20px] sm:right-[-30px] z-20">
                  <div className="animate-orbit-reverse">
                    <div className="w-48 sm:w-52 p-3 sm:p-3.5 rounded-2xl bg-[#111726]/95 border border-[#1f293d] shadow-2xl backdrop-blur-md space-y-2 hover:border-[#00D2FF]/60 transition-all hover:scale-105 duration-200 cursor-pointer">
                      <div className="flex items-center justify-between">
                        <div className="w-6 h-6 rounded-md bg-[#5E6AD2]/20 border border-[#5E6AD2]/30 flex items-center justify-center font-bold text-[#5E6AD2] text-[11px]">
                          A
                        </div>
                        <span className="text-[9px] font-mono text-slate-300 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700">
                          On-site
                        </span>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">UX Designer</h4>
                        <p className="text-[10px] text-slate-400">Artboard Studios</p>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-[#1f293d]/80 text-[10px]">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Clock className="w-2.5 h-2.5" /> Contract
                        </span>
                        <span className="font-mono font-bold text-[#00F5A0]">$90K - $110K</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ===== SATELLITE 3: Product Manager (Bottom Left Position at ~240 deg) ===== */}
                <div className="absolute bottom-6 left-[-20px] sm:left-[-30px] z-20">
                  <div className="animate-orbit-reverse">
                    <div className="w-52 sm:w-56 p-3 sm:p-3.5 rounded-2xl bg-[#111726]/95 border border-[#1f293d] shadow-2xl backdrop-blur-md space-y-2 hover:border-[#00F5A0]/60 transition-all hover:scale-105 duration-200 cursor-pointer">
                      <div className="flex items-center justify-between">
                        <div className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-500/30 flex items-center justify-center font-bold text-amber-400 text-[11px]">
                          T
                        </div>
                        <span className="text-[9px] font-mono text-slate-300 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700">
                          Hybrid
                        </span>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">Product Manager</h4>
                        <p className="text-[10px] text-slate-400">TechFlow Inc.</p>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-[#1f293d]/80 text-[10px]">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Clock className="w-2.5 h-2.5" /> Full Time
                        </span>
                        <span className="font-mono font-bold text-[#00F5A0]">$130K - $150K</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= METRICS COUNTER BAR ================= */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-12 pb-10 border-b border-[#1f293d]/70">
          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#00F5A0] tracking-tight">
              3,875
            </div>
            <div className="text-xs text-slate-400 font-medium mt-1">
              CVs Processed This Month
            </div>
          </div>

          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#00F5A0] tracking-tight">
              92%
            </div>
            <div className="text-xs text-slate-400 font-medium mt-1">
              Success Rate
            </div>
          </div>

          <div>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#00F5A0] tracking-tight">
              14,230
            </div>
            <div className="text-xs text-slate-400 font-medium mt-1">
              Jobs Filled
            </div>
          </div>
        </div>

        {/* ================= 3 VALUE PROPOSITIONS CARDS (from image) ================= */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-10">
          {/* Card 1: AI-Powered Matching */}
          <div className="p-6 rounded-2xl bg-[#111726]/80 border border-[#1f293d] space-y-3.5 hover:border-[#00F5A0]/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center text-[#00F5A0]">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">AI-Powered Matching</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Our advanced algorithm finds the perfect job matches based on your skills and preferences.
            </p>
          </div>

          {/* Card 2: Verified Employers */}
          <div className="p-6 rounded-2xl bg-[#111726]/80 border border-[#1f293d] space-y-3.5 hover:border-[#00F5A0]/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center text-[#00F5A0]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">Verified Employers</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              All companies on our platform are thoroughly vetted to ensure legitimate opportunities.
            </p>
          </div>

          {/* Card 3: Real-time Updates */}
          <div className="p-6 rounded-2xl bg-[#111726]/80 border border-[#1f293d] space-y-3.5 hover:border-[#00F5A0]/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-[#00F5A0]/10 border border-[#00F5A0]/20 flex items-center justify-center text-[#00F5A0]">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">Real-time Updates</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Get instant notifications when new positions matching your profile become available.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
