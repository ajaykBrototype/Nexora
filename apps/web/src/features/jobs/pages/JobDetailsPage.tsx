import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  Briefcase,
  MapPin,
  Users,
  Calendar,
  DollarSign,
  Award,
  CheckCircle2,
  GitBranch,
  HelpCircle,
  RefreshCw,
  AlertTriangle,
  Edit3,
  Globe,
  PauseCircle,
  Trash2,
} from 'lucide-react';
import { JobsLayout } from '../components/JobsLayout';
import { JobStatusBadge } from '../components/JobStatusBadge';
import { JobActionModal, type JobActionType } from '../components/JobActionModal';
import { jobsApi } from '../services/jobsApi';
import type { JobRecord } from '../types/job.types';

export const JobDetailsPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const stateJob = (location.state as { job?: JobRecord } | null)?.job || null;
  const [job, setJob] = useState<JobRecord | null>(stateJob);
  const [isLoading, setIsLoading] = useState(!stateJob);
  const [error, setError] = useState<string | null>(null);
  const [actionType, setActionType] = useState<JobActionType | null>(null);
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleConfirmAction = async () => {
    if (!job || !actionType) return;
    setIsActionSubmitting(true);
    setActionError(null);
    try {
      if (actionType === 'PUBLISH') {
        const updated = await jobsApi.publishJob(job.id);
        setJob((prev) => (prev ? { ...prev, status: updated.status } : updated));
      } else if (actionType === 'PAUSE') {
        const updated = await jobsApi.pauseJob(job.id);
        setJob((prev) => (prev ? { ...prev, status: updated.status } : updated));
      } else if (actionType === 'DELETE') {
        await jobsApi.deleteJob(job.id);
        navigate('/company/jobs', { replace: true });
        return;
      }
      setActionType(null);
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string | string[] } | undefined)?.message
        : undefined;
      setActionError(
        Array.isArray(msg) ? msg.join(', ') : msg || 'Failed to perform job action.',
      );
    } finally {
      setIsActionSubmitting(false);
    }
  };

  useEffect(() => {
    if (!jobId) return;

    let cancelled = false;
    const loadJob = async () => {
      if (!stateJob) setIsLoading(true);
      setError(null);
      try {
        const fullJob = await jobsApi.getJobById(jobId);
        if (!cancelled) {
          setJob(fullJob);
        }
      } catch {
        if (!cancelled && !stateJob) {
          setError('Unable to retrieve job details from Job Service.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadJob();
    return () => {
      cancelled = true;
    };
  }, [jobId, stateJob]);

  if (isLoading) {
    return (
      <JobsLayout>
        <div className="p-16 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs font-mono">
          <RefreshCw className="w-5 h-5 animate-spin text-[#10B981]" />
          <span>Loading job details...</span>
        </div>
      </JobsLayout>
    );
  }

  if (error || !job) {
    return (
      <JobsLayout>
        <div className="p-12 rounded-2xl bg-[#1B222D] border border-slate-800/80 text-center space-y-4 max-w-lg mx-auto mt-8">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-base font-bold text-white">Job Details Unavailable</h2>
          <p className="text-xs text-slate-400">
            {error || 'This job requisition could not be loaded.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/company/jobs')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 text-xs font-semibold text-white hover:border-[#10B981]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Jobs</span>
          </button>
        </div>
      </JobsLayout>
    );
  }

  const salaryText =
    job.minSalary != null || job.maxSalary != null
      ? `${job.currency || 'INR'} ${(job.minSalary ?? 0).toLocaleString()} - ${
          job.maxSalary != null ? job.maxSalary.toLocaleString() : '—'
        }${job.salaryPeriod ? ` / ${job.salaryPeriod.toLowerCase()}` : ''}`
      : 'Not specified';

  return (
    <JobsLayout>
      <div className="space-y-6 pb-12">
        {/* Header */}
        <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-mono text-slate-400">
              Company / Jobs Management / <span className="text-[#10B981]">{job.title}</span>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {job.title}
              </h1>
              <JobStatusBadge status={job.status} />
            </div>
            <p className="text-xs text-slate-400">
              {job.category?.name || 'Uncategorized'} • Created{' '}
              {new Date(job.createdAt).toLocaleDateString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => navigate('/company/jobs')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Jobs</span>
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(`/company/jobs/${job.id}/edit`, { state: { job } })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-sky-400"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>

            {(job.status === 'DRAFT' || job.status === 'PAUSED') && (
              <button
                type="button"
                onClick={() => {
                  setActionType('PUBLISH');
                  setActionError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0A0D14] text-xs font-semibold"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Publish</span>
              </button>
            )}

            {job.status === 'PUBLISHED' && (
              <button
                type="button"
                onClick={() => {
                  setActionType('PAUSE');
                  setActionError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A0D14] text-xs font-semibold"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setActionType('DELETE');
                setActionError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-400 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <Briefcase className="w-5 h-5 text-[#10B981] shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Employment & Work Mode</p>
              <p className="text-xs font-semibold text-white">
                {job.employmentType.replace(/_/g, ' ')} • {job.workMode}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <Award className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Experience Level</p>
              <p className="text-xs font-semibold text-white">
                {job.experienceLevel}
                {job.minExperience != null || job.maxExperience != null
                  ? ` (${job.minExperience ?? 0}-${job.maxExperience ?? '+'} yrs)`
                  : ''}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <Users className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Openings</p>
              <p className="text-xs font-semibold text-white">
                {job.numberOfOpenings} position{job.numberOfOpenings > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <DollarSign className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Salary Range</p>
              <p className="text-xs font-semibold text-white">{salaryText}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <MapPin className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Locations</p>
              <p className="text-xs font-semibold text-white">
                {job.locations?.map((l) => l.city).join(', ') || '—'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <Calendar className="w-5 h-5 text-slate-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Application Deadline</p>
              <p className="text-xs font-semibold text-white">
                {job.applicationDeadline
                  ? new Date(job.applicationDeadline).toLocaleDateString()
                  : 'No deadline set'}
              </p>
            </div>
          </div>
        </div>

        {/* Job Information */}
        <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
            Job Information
          </h2>
          <div>
            <p className="text-slate-400 font-semibold mb-1">Summary</p>
            <p className="text-slate-200 leading-relaxed">{job.summary}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold mb-1">Description</p>
            <p className="text-slate-200 leading-relaxed whitespace-pre-line">
              {job.description}
            </p>
          </div>
          {job.roleOverview && (
            <div>
              <p className="text-slate-400 font-semibold mb-1">Role Overview</p>
              <p className="text-slate-200 leading-relaxed">{job.roleOverview}</p>
            </div>
          )}
          {job.expectedOutcomes && (
            <div>
              <p className="text-slate-400 font-semibold mb-1">Expected Outcomes</p>
              <p className="text-slate-200 leading-relaxed">{job.expectedOutcomes}</p>
            </div>
          )}
        </div>

        {/* Skills & Benefits */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
            <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
              Skills
            </h2>
            {job.skills && job.skills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {job.skills.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10141D] border border-slate-800 text-xs text-white"
                  >
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-[10px] font-mono text-[#10B981]">
                      {s.requirementType}
                    </span>
                    {s.proficiency && (
                      <span className="text-[10px] font-mono text-slate-400">
                        • {s.proficiency}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No skills specified.</p>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
            <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
              Benefits
            </h2>
            {job.benefits && job.benefits.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-slate-200">
                {job.benefits.map((b, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                    <span>{b.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No benefits specified.</p>
            )}
          </div>
        </div>

        {/* Responsibilities & Qualifications */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
            <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
              Responsibilities
            </h2>
            {job.responsibilities && job.responsibilities.length > 0 ? (
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200">
                {job.responsibilities.map((r, idx) => (
                  <li key={idx}>{r.description}</li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-slate-500">No responsibilities listed.</p>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
            <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
              Qualifications
            </h2>
            {job.qualifications && job.qualifications.length > 0 ? (
              <div className="space-y-2 text-xs">
                {job.qualifications.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#10141D] border border-slate-800"
                  >
                    <span className="text-[10px] font-mono text-[#10B981] mr-2">
                      {q.type}
                    </span>
                    <span className="font-semibold text-white">{q.title}</span>
                    {q.description && (
                      <p className="text-slate-400 mt-1">{q.description}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No qualifications listed.</p>
            )}
          </div>
        </div>

        {/* Hiring Stages & Screening Questions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
            <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#10B981]" />
              <span>Hiring Stages</span>
            </h2>
            {job.hiringStages && job.hiringStages.length > 0 ? (
              <div className="space-y-2 text-xs">
                {job.hiringStages.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#10141D] border border-slate-800 flex items-start gap-2.5"
                  >
                    <span className="font-mono text-[#10B981] font-bold">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-white">{s.name}</p>
                      {s.description && (
                        <p className="text-slate-400 mt-0.5">{s.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No hiring stages configured.</p>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
            <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-sky-400" />
              <span>Screening Questions</span>
            </h2>
            {job.screeningQuestions && job.screeningQuestions.length > 0 ? (
              <div className="space-y-2 text-xs">
                {job.screeningQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#10141D] border border-slate-800 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-[#10B981]">
                        {q.type}
                      </span>
                      {q.isRequired && (
                        <span className="text-[10px] font-mono text-amber-400">
                          Required
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-white">{q.question}</p>
                    {q.options && q.options.length > 0 && (
                      <p className="text-[11px] text-slate-400">
                        Options: {q.options.map((o) => o.label).join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No screening questions configured.</p>
            )}
          </div>
        </div>

        {/* Metadata */}
        <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
          <span>Job ID: {job.id}</span>
          <span>Created: {new Date(job.createdAt).toLocaleString()}</span>
          <span>Updated: {new Date(job.updatedAt).toLocaleString()}</span>
        </div>
      </div>

      <JobActionModal
        isOpen={Boolean(actionType)}
        action={actionType}
        jobTitle={job.title}
        isSubmitting={isActionSubmitting}
        error={actionError}
        onClose={() => {
          if (!isActionSubmitting) {
            setActionType(null);
            setActionError(null);
          }
        }}
        onConfirm={handleConfirmAction}
      />
    </JobsLayout>
  );
};
