import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  Eye,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { JobsLayout } from '../components/JobsLayout';
import { jobsApi } from '../services/jobsApi';
import {
  recruiterApplicationsApi,
  type RecruiterApplicationStatus,
  type RecruiterJobApplicationItem,
} from '../api/recruiterApplications.api';
import {
  companyTeamApi,
  type CompanyTeamMember,
} from '@/features/company/team/api/companyTeam.api';
import type { JobRecord } from '../types/job.types';

const STATUS_FILTERS: Array<'ALL' | RecruiterApplicationStatus> = [
  'ALL',
  'SUBMITTED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFERED',
  'REJECTED',
  'WITHDRAWN',
];

const STATUS_BADGES: Record<string, string> = {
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

function shortenId(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}...` : id;
}

function extractError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Failed to load applicants';
}

export const RecruiterJobApplicationsPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  const [job, setJob] = useState<JobRecord | null>(null);
  const [applications, setApplications] = useState<RecruiterJobApplicationItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RecruiterApplicationStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!jobId) return;
    setLoading(true);
    setError(null);
    try {
      const [jobData, appsData] = await Promise.all([
        jobsApi.getJobById(jobId),
        recruiterApplicationsApi.getApplicationsForJob(jobId),
      ]);
      setJob(jobData);
      setApplications(appsData.filter((app) => app.status !== 'DRAFT'));
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const query = search.trim().toLowerCase();
  const filteredApplications = applications.filter((app) => {
    if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
    if (!query) return true;
    const fullName = [app.firstName, app.lastName].filter(Boolean).join(' ').toLowerCase();
    const skillMatch = (app.skills ?? []).some((s) =>
      s.name.toLowerCase().includes(query),
    );
    return (
      fullName.includes(query) ||
      (app.email ?? '').toLowerCase().includes(query) ||
      (app.headline ?? '').toLowerCase().includes(query) ||
      (app.location ?? '').toLowerCase().includes(query) ||
      skillMatch ||
      app.id.toLowerCase().includes(query) ||
      (app.resumeFileName ?? '').toLowerCase().includes(query)
    );
  });

  const hasActiveFilters = search.trim().length > 0 || statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
  };

  const [recruiters, setRecruiters] = useState<CompanyTeamMember[]>([]);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  useEffect(() => {
    companyTeamApi
      .listMembers()
      .then((members) => {
        setRecruiters(
          members.filter(
            (m) => m.role === 'RECRUITER' && m.status === 'ACTIVE',
          ),
        );
      })
      .catch(() => {
        // Non-owners (e.g. recruiters) cannot list team members
      });
  }, []);

  const handleAssignRecruiter = async (
    applicationId: string,
    recruiterId: string,
  ) => {
    setAssigningId(applicationId);
    try {
      const updated = await recruiterApplicationsApi.assignRecruiter(
        applicationId,
        recruiterId || null,
      );
      setApplications((prev) =>
        prev.map((item) =>
          item.id === applicationId
            ? { ...item, assignedRecruiterId: updated.assignedRecruiterId }
            : item,
        ),
      );
    } catch {
      // Keep existing state on failure
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <JobsLayout>
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => navigate('/company/applications')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Applications
            </button>
            <h1 className="text-2xl font-bold text-white">
              {job ? job.title : 'Job Applicants'}
            </h1>
            {job && (
              <p className="text-xs text-slate-400">
                {[
                  job.department,
                  job.employmentType?.replace(/_/g, ' '),
                  job.workMode?.replace(/_/g, ' '),
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void fetchData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by candidate name, email, headline, location, skills, or resume..."
                className="w-full pl-9 pr-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-white placeholder:text-slate-500 outline-none"
              />
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 self-start sm:self-auto"
              >
                <X className="w-3.5 h-3.5" />
                Clear Filters
              </button>
            )}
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
                  {status.replace(/_/g, ' ')}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300 flex items-center justify-between gap-4">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void fetchData()}
              className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold text-red-200 shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading applicants...
          </div>
        ) : error ? null : filteredApplications.length === 0 ? (
          <div className="rounded-2xl bg-[#1B222D] border border-slate-800/80 p-10 text-center space-y-3">
            <Users className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              {hasActiveFilters
                ? 'No applications match the current filters.'
                : 'No submitted applications for this job yet.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredApplications.map((app) => {
              const badgeClass =
                STATUS_BADGES[app.status] ??
                'bg-slate-700/40 text-slate-300 border-slate-600/50';
              const fullName = [app.firstName, app.lastName]
                .filter(Boolean)
                .join(' ');
              const latestExperience = app.experience?.[0];
              const latestEducation = app.education?.[0];
              const visibleSkills = (app.skills ?? []).slice(0, 8);
              const extraSkillsCount = Math.max(0, (app.skills?.length ?? 0) - 8);

              return (
                <div
                  key={app.id}
                  className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
                >
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-white">
                        {fullName || 'Candidate profile unavailable'}
                      </h2>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                      >
                        {app.status.replace(/_/g, ' ')}
                      </span>
                      <span
                        className="text-[11px] text-slate-500 font-mono"
                        title={app.id}
                      >
                        ID: {shortenId(app.id)}
                      </span>
                    </div>

                    {app.headline && (
                      <p className="text-sm font-medium text-slate-200">
                        {app.headline}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      {app.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          {app.location}
                        </span>
                      )}
                      {app.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          {app.email}
                        </span>
                      )}
                      {app.resumeFileName && (
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          {app.resumeFileName}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        Submitted: {formatDate(app.submittedAt ?? app.createdAt)}
                      </span>
                    </div>

                    {app.professionalSummary && (
                      <p className="text-xs text-slate-300 line-clamp-2">
                        {app.professionalSummary}
                      </p>
                    )}

                    {(latestExperience || latestEducation) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        {latestExperience && (
                          <span className="inline-flex items-center gap-1">
                            <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                            {latestExperience.jobTitle} at {latestExperience.company}
                          </span>
                        )}
                        {latestEducation && (
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                            {latestEducation.degree} — {latestEducation.institution}
                          </span>
                        )}
                      </div>
                    )}

                    {visibleSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {visibleSkills.map((skill) => (
                          <span
                            key={skill.id}
                            className="px-2 py-0.5 rounded-md bg-[#10141D] border border-slate-700/80 text-[11px] text-slate-300"
                          >
                            {skill.name}
                          </span>
                        ))}
                        {extraSkillsCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-[#10141D] border border-slate-800 text-[11px] text-slate-400">
                            +{extraSkillsCount} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0 self-start">
                    <button
                      type="button"
                      onClick={() => navigate(`/company/applications/${app.id}`)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Application
                    </button>

                    {recruiters.length > 0 && (
                      <select
                        aria-label="Assign Recruiter"
                        disabled={assigningId === app.id}
                        value={app.assignedRecruiterId ?? ''}
                        onChange={(e) =>
                          void handleAssignRecruiter(app.id, e.target.value)
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#10141D] border border-slate-700/80 text-xs text-slate-200 focus:outline-none focus:border-[#10B981] disabled:opacity-50"
                      >
                        <option value="">Assign Recruiter...</option>
                        {recruiters.map((r) => (
                          <option key={r.id} value={r.identityUserId}>
                            {r.name || r.email}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </JobsLayout>
  );
};
