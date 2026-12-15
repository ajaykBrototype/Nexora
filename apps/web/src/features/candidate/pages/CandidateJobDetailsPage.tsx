import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
} from 'lucide-react';
import { CandidateLayout } from '../components/CandidateLayout';
import { apiClient } from '@/services/api/axios';
import { jobsApi } from '@/features/jobs/services/jobsApi';
import type { JobRecord } from '@/features/jobs/types/job.types';

export const CandidateJobDetailsPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  const [job, setJob] = useState<JobRecord | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setCompanyName(null);

    jobsApi
      .getPublicJobById(jobId)
      .then(async (data) => {
        if (cancelled) return;
        setJob(data);
        if (data.organizationId) {
          try {
            const res = await apiClient.get<{ name?: string }>(
              `/organizations/public/${data.organizationId}`,
            );
            if (!cancelled && res.data?.name) {
              setCompanyName(res.data.name);
            }
          } catch {
            // Keep companyName null if lookup fails
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('This job is unavailable, expired, or has not been published yet.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [jobId]);

  if (isLoading) {
    return (
      <CandidateLayout>
        <div className="p-16 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs font-mono">
          <RefreshCw className="w-5 h-5 animate-spin text-[#10B981]" />
          <span>Loading job details...</span>
        </div>
      </CandidateLayout>
    );
  }

  if (error || !job) {
    return (
      <CandidateLayout>
        <div className="p-12 rounded-2xl bg-[#1B222D] border border-slate-800/80 text-center space-y-4 max-w-lg mx-auto mt-8">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-base font-bold text-white">Job Unavailable</h2>
          <p className="text-xs text-slate-400">
            {error || 'The requested job could not be found.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/candidate/dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 text-xs font-semibold text-white hover:border-[#10B981]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Jobs</span>
          </button>
        </div>
      </CandidateLayout>
    );
  }

  const salaryText =
    job.isSalaryVisible && (job.minSalary != null || job.maxSalary != null)
      ? `${job.currency || 'INR'} ${(job.minSalary ?? 0).toLocaleString()} - ${
          job.maxSalary != null ? job.maxSalary.toLocaleString() : '—'
        }${job.salaryPeriod ? ` / ${job.salaryPeriod.toLowerCase()}` : ''}`
      : null;

  const requiredSkills = (job.skills || []).filter(
    (s) => s.requirementType === 'REQUIRED',
  );
  const preferredSkills = (job.skills || []).filter(
    (s) => s.requirementType === 'PREFERRED',
  );
  const minQualifications = (job.qualifications || []).filter(
    (q) => q.type === 'MINIMUM',
  );
  const prefQualifications = (job.qualifications || []).filter(
    (q) => q.type === 'PREFERRED',
  );

  return (
    <CandidateLayout>
      <div className="space-y-6 pb-12">
        {/* Header */}
        <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono text-slate-400">
              Find Jobs / <span className="text-[#10B981]">{job.title}</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {job.title}
            </h1>
            {companyName && (
              <p className="text-sm font-medium text-slate-200">{companyName}</p>
            )}
            <p className="text-xs text-slate-400">
              {job.category?.name || 'General'}
              {job.department ? ` • ${job.department}` : ''} • Posted{' '}
              {new Date(job.createdAt).toLocaleDateString()}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            <button
              type="button"
              onClick={() => navigate(`/candidate/jobs/${job.id}/apply`)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-bold transition-colors"
            >
              <span>Apply Now</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/candidate/dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Jobs</span>
            </button>
          </div>
        </div>

        {/* Overview Grid */}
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
            <MapPin className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Locations</p>
              <p className="text-xs font-semibold text-white">
                {job.locations?.map((l) => l.city).join(', ') || 'Flexible'}
              </p>
            </div>
          </div>

          {salaryText && (
            <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
              <DollarSign className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-[11px] text-slate-400">Salary Range</p>
                <p className="text-xs font-semibold text-white">{salaryText}</p>
              </div>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
            <Users className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Openings</p>
              <p className="text-xs font-semibold text-white">
                {job.numberOfOpenings} position{job.numberOfOpenings > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          {job.applicationDeadline && (
            <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex items-center gap-3">
              <Calendar className="w-5 h-5 text-slate-400 shrink-0" />
              <div>
                <p className="text-[11px] text-slate-400">Application Deadline</p>
                <p className="text-xs font-semibold text-white">
                  {new Date(job.applicationDeadline).toLocaleDateString()}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Description */}
        <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
            Role Description
          </h2>
          <div>
            <p className="text-slate-400 font-semibold mb-1">Summary</p>
            <p className="text-slate-200 leading-relaxed">{job.summary}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold mb-1">Full Description</p>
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

        {/* Responsibilities & Qualifications */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {job.responsibilities && job.responsibilities.length > 0 && (
            <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
              <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
                Responsibilities
              </h2>
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200">
                {job.responsibilities.map((r, idx) => (
                  <li key={idx}>{r.description}</li>
                ))}
              </ol>
            </div>
          )}

          {(minQualifications.length > 0 || prefQualifications.length > 0) && (
            <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4 text-xs">
              <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
                Qualifications
              </h2>
              {minQualifications.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                    Minimum Qualifications
                  </p>
                  {minQualifications.map((q, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-[#10141D] border border-slate-800">
                      <p className="font-semibold text-white">{q.title}</p>
                      {q.description && <p className="text-slate-400 mt-1">{q.description}</p>}
                    </div>
                  ))}
                </div>
              )}
              {prefQualifications.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                    Preferred Qualifications
                  </p>
                  {prefQualifications.map((q, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-[#10141D] border border-slate-800">
                      <p className="font-semibold text-white">{q.title}</p>
                      {q.description && <p className="text-slate-400 mt-1">{q.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Skills & Benefits */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(requiredSkills.length > 0 || preferredSkills.length > 0) && (
            <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
              <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
                Skills
              </h2>
              {requiredSkills.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#10B981]">Required</p>
                  <div className="flex flex-wrap gap-2">
                    {requiredSkills.map((s, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-xl bg-[#10141D] border border-slate-800 text-xs text-white"
                      >
                        {s.name}
                        {s.proficiency && (
                          <span className="text-[10px] font-mono text-slate-400 ml-1.5">
                            • {s.proficiency}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {preferredSkills.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-sky-400">Preferred</p>
                  <div className="flex flex-wrap gap-2">
                    {preferredSkills.map((s, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-xl bg-[#10141D] border border-slate-800 text-xs text-slate-300"
                      >
                        {s.name}
                        {s.proficiency && (
                          <span className="text-[10px] font-mono text-slate-400 ml-1.5">
                            • {s.proficiency}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {job.benefits && job.benefits.length > 0 && (
            <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
              <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5">
                Benefits
              </h2>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {job.benefits.map((b, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                    <span>{b.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Hiring Stages & Screening Questions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {job.hiringStages && job.hiringStages.length > 0 && (
            <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
              <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#10B981]" />
                <span>Hiring Process</span>
              </h2>
              <div className="space-y-2 text-xs">
                {job.hiringStages.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#10141D] border border-slate-800 flex items-start gap-2.5"
                  >
                    <span className="font-mono text-[#10B981] font-bold">#{idx + 1}</span>
                    <div>
                      <p className="font-semibold text-white">{s.name}</p>
                      {s.description && (
                        <p className="text-slate-400 mt-0.5">{s.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {job.screeningQuestions && job.screeningQuestions.length > 0 && (
            <div className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
              <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-2.5 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-sky-400" />
                <span>Application Questions</span>
              </h2>
              <div className="space-y-2 text-xs">
                {job.screeningQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#10141D] border border-slate-800 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-[#10B981]">{q.type}</span>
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
            </div>
          )}
        </div>
      </div>
    </CandidateLayout>
  );
};
