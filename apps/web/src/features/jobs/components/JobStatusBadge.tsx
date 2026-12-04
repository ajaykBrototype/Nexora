import React from 'react';
import type { JobStatus } from '../types/job.types';

interface JobStatusBadgeProps {
  status: JobStatus;
}

export const JobStatusBadge: React.FC<JobStatusBadgeProps> = ({ status }) => {
  const styles: Record<JobStatus, string> = {
    PUBLISHED: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
    DRAFT: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
    PAUSED: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    CLOSED: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    ARCHIVED: 'bg-zinc-800 text-zinc-400 border-zinc-700',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
        styles[status] || styles.DRAFT
      }`}
    >
      {status}
    </span>
  );
};
