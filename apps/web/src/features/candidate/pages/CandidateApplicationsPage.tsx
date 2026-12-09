import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Briefcase,
  Calendar,
  Edit3,
  ExternalLink,
  FileText,
  Loader2,
} from 'lucide-react';
import { CandidateLayout } from '../components/CandidateLayout';
import {
  applicationsApi,
  type ApplicationDraftResponse,
  type ApplicationStatus,
} from '../api/applications.api';

const STATUS_OPTIONS: Array<'ALL' | ApplicationStatus> = [
  'ALL',
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'REJECTED',
  'WITHDRAWN',
];

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
  SUBMITTED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  UNDER_REVIEW: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  SHORTLISTED: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  INTERVIEW: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  OFFERED: 'bg-green-500/15 text-green-300 border-green-500/30',
  REJECTED: 'bg-red-500/15 text-red-300 border-red-500/30',
  WITHDRAWN: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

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
  return err instanceof Error ? err.message : 'Failed to load applications';
}

export const CandidateApplicationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<ApplicationDraftResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    applicationsApi
      .getMyApplications()
      .then((data) => setApplications(data))
      .catch((err) => setError(extractError(err)))
      .finally(() => setLoading(false));
  }, []);

  const filteredApplications =
    statusFilter === 'ALL'
      ? applications
      : applications.filter((app) => app.status === statusFilter);

  return (
    <CandidateLayout>
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">My Applications</h1>
            <p className="text-sm text-slate-400">
              Track your job applications and continue editing saved drafts.
            </p>
          </div>
          <Link
            to="/candidate/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5" />
            Browse Jobs
          </Link>
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#10B981] text-[#0A0D14] border-[#10B981]'
                    : 'bg-[#1B222D] text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {status.replace(/_/g, ' ')}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading your applications...
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="rounded-2xl bg-[#1B222D] border border-slate-800/80 p-10 text-center space-y-3">
            <FileText className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              {statusFilter === 'ALL'
                ? 'You have not started any job applications yet.'
                : `No applications with status ${statusFilter.replace(/_/g, ' ')}.`}
            </p>
            <Link
              to="/candidate/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold"
            >
              Find Jobs
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredApplications.map((app) => {
              const badgeClass =
                STATUS_STYLES[app.status] ??
                'bg-slate-700/40 text-slate-300 border-slate-600/50';
              return (
                <div
                  key={app.id}
                  className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                      >
                        {app.status.replace(/_/g, ' ')}
                      </span>
                      <span className="text-xs text-slate-400">
                        Job ID: <span className="text-slate-200 font-mono">{app.jobId}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        Updated: {formatDate(app.updatedAt)}
                      </span>
                      {app.submittedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#10B981]" />
                          Submitted: {formatDate(app.submittedAt)}
                        </span>
                      )}
                      {app.resumeFileName && (
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          {app.resumeFileName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={`/candidate/jobs/${app.jobId}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Job
                    </Link>
                    {app.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/candidate/jobs/${app.jobId}/apply?applicationId=${app.id}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Continue Editing
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CandidateLayout>
  );
};
