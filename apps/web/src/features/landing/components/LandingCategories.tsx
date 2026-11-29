import React from 'react';
import { Link } from 'react-router-dom';
import { POPULAR_CATEGORIES } from '../data/landingData';
import {
  Cpu,
  Server,
  Layers,
  Cloud,
  Shield,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';

export const LandingCategories: React.FC = () => {
  const getIcon = (name: string) => {
    switch (name) {
      case 'Cpu':
        return <Cpu className="w-5 h-5 text-[#00F5A0]" />;
      case 'Server':
        return <Server className="w-5 h-5 text-[#00D2FF]" />;
      case 'Layers':
        return <Layers className="w-5 h-5 text-[#00F5A0]" />;
      case 'Cloud':
        return <Cloud className="w-5 h-5 text-[#00D2FF]" />;
      case 'Shield':
        return <Shield className="w-5 h-5 text-[#00F5A0]" />;
      default:
        return <Cpu className="w-5 h-5 text-[#00F5A0]" />;
    }
  };

  return (
    <section id="categories" className="py-16 border-t border-[#1f293d]/60 relative">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#00F5A0] mb-2">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>HIGH DEMAND VERTICALS</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Popular Job Categories
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Top tier engineering roles filtered by verified compensation benchmarks.
            </p>
          </div>

          <Link
            to="/register"
            className="text-xs font-semibold text-[#00F5A0] hover:text-[#00df90] inline-flex items-center gap-1.5"
          >
            <span>Explore all 24 categories</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {POPULAR_CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              to="/register"
              className="p-4 rounded-2xl bg-[#111726]/80 border border-[#1f293d] hover:border-[#00F5A0]/50 hover:bg-[#141c2e] transition-all group flex flex-col justify-between h-44 shadow-lg"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#0b0f17] border border-[#1f293d] flex items-center justify-center group-hover:scale-110 transition-transform">
                    {getIcon(cat.iconName)}
                  </div>
                  {cat.isHot && (
                    <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#00F5A0]/10 text-[#00F5A0] border border-[#00F5A0]/30">
                      HOT
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-bold text-white group-hover:text-[#00F5A0] transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {cat.openings.toLocaleString()}+ openings
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#1f293d]/60 flex items-center justify-between">
                <span className="text-[11px] font-mono font-semibold text-slate-300">
                  {cat.salaryRange}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#00F5A0] group-hover:translate-x-1 transition-all" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
