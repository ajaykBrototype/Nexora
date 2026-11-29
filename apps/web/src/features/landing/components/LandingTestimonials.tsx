import React from 'react';
import { TESTIMONIALS } from '../data/landingData';
import { Star, MessageSquare } from 'lucide-react';

export const LandingTestimonials: React.FC = () => {
  return (
    <section className="py-16 border-t border-[#1f293d]/60 bg-[#070a10]/40 relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-12 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#00F5A0]">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>VERIFIED PLACEMENT STORIES</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Real Stories from Placed Pros
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            See how top-decile engineers bypassed algorithmic filters to secure their ideal roles.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.id}
              className="p-6 rounded-2xl bg-[#111726]/80 border border-[#1f293d] space-y-4 hover:border-[#00F5A0]/40 transition-colors shadow-lg"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-[#00F5A0]">
                  {[...Array(t.rating)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[#00F5A0]/10 text-[#00F5A0] border border-[#00F5A0]/20">
                  {t.matchTime}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 italic leading-relaxed">
                “{t.quote}”
              </p>

              <div className="flex items-center gap-3 pt-2 border-t border-[#1f293d]/60">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#00F5A0] to-[#00D2FF] text-[#0b0f17] font-bold text-xs flex items-center justify-center shrink-0">
                  {t.avatarText}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">{t.name}</h4>
                  <p className="text-[11px] text-slate-400">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
