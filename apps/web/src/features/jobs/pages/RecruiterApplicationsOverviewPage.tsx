import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Briefcase,
  Calendar,
  Loader2,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { JobsLayout } from '../components/JobsLayout';
import { jobsApi } from '../services/jobsApi';
import type { JobRecord, JobStatus } from '../types/job.types';

const STATUS_FILTERS: Array<'ALL' | JobStatus> = [
  'ALL',
  'PUBLISHED',
  'DRAFT',
  'PAUSED',
  'CLOSED',
  'ARCHIVED',
];

const STATUS_BADGES: Record<string, string> = {
  PUBLISHED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  DRAFT: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
  PAUSED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CLOSED: 'bg-red-500/15 text-red-300 border-red-500/30',
  ARCHIVED: 'bg-slate-800 text-slate-400 border-slate-700',
};

function formatLabel(value?: string | null): string {
  if (!value) return '—';
  return value.replace(/_/g, ' ');
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function extractError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Failed to load organization jobs';
}

export const RecruiterApplicationsOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | JobStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await jobsApi.listJobs({
        search: search.trim() || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: 50,
      });
      setJobs(response.data ?? []);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  return (
    <JobsLayout>
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Applications</h1>
            <p className="text-sm text-slate-400">
              Select a job from your organization to view its applicants.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchJobs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search organization jobs by title..."
              className="w-full pl-9 pr-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-white placeholder:text-slate-500 outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#10B981] text-[#0A0D14] border-[#10B981]'
                      : 'bg-[#10141D] text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {formatLabel(status)}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading organization jobs...
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl bg-[#1B222D] border border-slate-800/80 p-10 text-center space-y-3">
            <Briefcase className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              No jobs found for your organization.
            </p>
            <button
              type="button"
              onClick={() => navigate('/company/jobs/create')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold"
            >
              Create a Job
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => {
              const badgeClass =
                STATUS_BADGES[job.status] ??
                'bg-slate-700/40 text-slate-300 border-slate-600/50';
              return (
                <div
                  key={job.id}
                  className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-white">{job.title}</h2>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                      >
                        {formatLabel(job.status)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      {job.department && <span>Department: {job.department}</span>}
                      <span>Employment: {formatLabel(job.employmentType)}</span>
                      <span>Work Mode: {formatLabel(job.workMode)}</span>
                      <span>Experience: {formatLabel(job.experienceLevel)}</span>
                      {job.applicationDeadline && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          Deadline: {formatDate(job.applicationDeadline)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/company/applications/job/${job.id}`)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold transition-colors shrink-0 self-start md:self-auto"
                  >
                    <Users className="w-3.5 h-3.5" />
                    View Applicants
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </JobsLayout>
  );
};
