import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  Edit3,
  Globe,
  PauseCircle,
  Trash2,
  AlertTriangle,
  Briefcase,
  RefreshCw,
} from 'lucide-react';
import { JobStatusBadge } from './JobStatusBadge';
import type { JobActionType } from './JobActionModal';
import type { JobRecord } from '../types/job.types';

interface JobsTableProps {
  jobs: JobRecord[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onAction?: (job: JobRecord, action: JobActionType) => void;
}

function formatSalaryRange(job: JobRecord): string {
  if (job.minSalary == null && job.maxSalary == null) return '—';
  const currency = job.currency || 'INR';
  const min = job.minSalary != null ? job.minSalary.toLocaleString() : '0';
  const max = job.maxSalary != null ? job.maxSalary.toLocaleString() : '—';
  const period = job.salaryPeriod ? `/${job.salaryPeriod.toLowerCase()}` : '';
  return `${currency} ${min} - ${max}${period}`;
}

export const JobsTable: React.FC<JobsTableProps> = ({
  jobs,
  isLoading,
  error,
  onRetry,
  onAction,
}) => {
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="p-16 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs font-mono">
        <RefreshCw className="w-5 h-5 animate-spin text-[#10B981]" />
        <span>Loading company requisitions...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-12 rounded-2xl bg-[#1B222D] border border-rose-500/20 text-center space-y-3">
        <AlertTriangle className="w-7 h-7 text-rose-400 mx-auto" />
        <p className="text-sm font-semibold text-white">Unable to load jobs</p>
        <p className="text-xs text-slate-400 max-w-md mx-auto">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="p-14 rounded-2xl bg-[#1B222D] border border-slate-800/80 text-center space-y-3">
        <div className="w-11 h-11 rounded-xl bg-[#10141D] border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
          <Briefcase className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-white">No jobs found</p>
        <p className="text-xs text-slate-400 max-w-sm mx-auto">
          No job requisitions match your current filters. Create a new draft job to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#1B222D] border border-slate-800/80 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#10141D]/70 border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <th className="py-3.5 px-4">Job Title</th>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4">Locations</th>
              <th className="py-3.5 px-4">Employment</th>
              <th className="py-3.5 px-4">Work Mode</th>
              <th className="py-3.5 px-4">Experience</th>
              <th className="py-3.5 px-4">Salary Range</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4">Created</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {jobs.map((job) => (
              <tr
                key={job.id}
                onClick={() => navigate(`/company/jobs/${job.id}`, { state: { job } })}
                className="hover:bg-[#10141D]/50 transition-colors cursor-pointer"
              >
                <td className="py-3.5 px-4">
                  <p className="font-semibold text-white">{job.title}</p>
                  {job.department && (
                    <p className="text-[11px] text-slate-400">{job.department}</p>
                  )}
                </td>
                <td className="py-3.5 px-4 text-slate-300">
                  {job.category?.name || '—'}
                </td>
                <td className="py-3.5 px-4 text-slate-300">
                  {job.locations?.length
                    ? job.locations.map((l) => l.city).join(', ')
                    : '—'}
                </td>
                <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                  {job.employmentType.replace(/_/g, ' ')}
                </td>
                <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                  {job.workMode}
                </td>
                <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                  {job.experienceLevel}
                </td>
                <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px] whitespace-nowrap">
                  {formatSalaryRange(job)}
                </td>
                <td className="py-3.5 px-4">
                  <JobStatusBadge status={job.status} />
                </td>
                <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                  {new Date(job.createdAt).toLocaleDateString()}
                </td>
                <td
                  className="py-3.5 px-4 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/company/jobs/${job.id}`, { state: { job } })
                      }
                      title="View Details"
                      className="p-1.5 rounded-lg text-slate-300 hover:text-[#10B981] hover:bg-[#10B981]/10 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/company/jobs/${job.id}/edit`, { state: { job } })
                      }
                      title="Edit Job"
                      className="p-1.5 rounded-lg text-slate-300 hover:text-sky-400 hover:bg-sky-500/10 transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {(job.status === 'DRAFT' || job.status === 'PAUSED') && onAction && (
                      <button
                        type="button"
                        onClick={() => onAction(job, 'PUBLISH')}
                        title="Publish Job"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-[#10B981] hover:bg-[#10B981]/10 transition-colors"
                      >
                        <Globe className="w-4 h-4" />
                      </button>
                    )}
                    {job.status === 'PUBLISHED' && onAction && (
                      <button
                        type="button"
                        onClick={() => onAction(job, 'PAUSE')}
                        title="Pause Job"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                      >
                        <PauseCircle className="w-4 h-4" />
                      </button>
                    )}
                    {onAction && (
                      <button
                        type="button"
                        onClick={() => onAction(job, 'DELETE')}
                        title="Delete Job"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
