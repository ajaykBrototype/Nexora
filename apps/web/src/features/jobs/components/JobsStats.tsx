import React from 'react';
import { Briefcase, CheckCircle2, FileEdit, XCircle } from 'lucide-react';
import type { JobRecord } from '../types/job.types';

interface JobsStatsProps {
  jobs: JobRecord[];
  totalCount: number;
  isLoading: boolean;
}

export const JobsStats: React.FC<JobsStatsProps> = ({
  jobs,
  totalCount,
  isLoading,
}) => {
  const publishedCount = jobs.filter((j) => j.status === 'PUBLISHED').length;
  const draftCount = jobs.filter((j) => j.status === 'DRAFT').length;
  const closedCount = jobs.filter((j) => j.status === 'CLOSED').length;

  const cards = [
    {
      label: 'Total Jobs',
      value: isLoading ? '—' : totalCount,
      icon: Briefcase,
      color: 'text-sky-400',
      bg: 'bg-sky-500/10 border-sky-500/20',
    },
    {
      label: 'Published Jobs',
      value: isLoading ? '—' : publishedCount,
      icon: CheckCircle2,
      color: 'text-[#10B981]',
      bg: 'bg-[#10B981]/10 border-[#10B981]/20',
    },
    {
      label: 'Draft Jobs',
      value: isLoading ? '—' : draftCount,
      icon: FileEdit,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Closed Jobs',
      value: isLoading ? '—' : closedCount,
      icon: XCircle,
      color: 'text-rose-400',
      bg: 'bg-rose-500/10 border-rose-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {card.label}
              </p>
              <p className="text-2xl font-bold text-white mt-1.5">{card.value}</p>
            </div>
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.bg}`}
            >
              <Icon className={`w-5 h-5 ${card.color}`} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
