import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Calendar,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { JobsLayout } from '../components/JobsLayout';
import { jobsApi } from '../services/jobsApi';
import {
  recruiterApplicationsApi,
  type RecruiterApplicationDetail,
  type RecruiterApplicationStatus,
} from '../api/recruiterApplications.api';
import type { JobRecord, JobScreeningQuestion } from '../types/job.types';

const ALLOWED_STATUS_TRANSITIONS: Record<string, RecruiterApplicationStatus[]> = {
  DRAFT: [],
  SUBMITTED: ['UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED'],
  UNDER_REVIEW: ['SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED'],
  SHORTLISTED: ['INTERVIEW', 'OFFERED', 'REJECTED'],
  INTERVIEW: ['SHORTLISTED', 'OFFERED', 'REJECTED'],
  OFFERED: ['REJECTED'],
  REJECTED: [],
  WITHDRAWN: [],
};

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

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function extractError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Failed to load application details';
}

export const RecruiterApplicationDetailPage: React.FC = () => {
  const { applicationId } = useParams<{ applicationId: string }>();
  const navigate = useNavigate();

  const [application, setApplication] = useState<RecruiterApplicationDetail | null>(null);
  const [job, setJob] = useState<JobRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingResume, setDownloadingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedStageId, setSelectedStageId] = useState<string>('');
  const [statusNote, setStatusNote] = useState<string>('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);
  const [isConflictError, setIsConflictError] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!applicationId) return;
    setLoading(true);
    setError(null);
    try {
      const appData = await recruiterApplicationsApi.getApplicationById(applicationId);
      setApplication(appData);
      try {
        const jobData = await jobsApi.getJobById(appData.jobId);
        setJob(jobData);
      } catch {
        setJob(null);
      }
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  const handleDownloadResume = async () => {
    if (!applicationId || downloadingResume || !application?.resumeFileName) {
      return;
    }
    setDownloadingResume(true);
    setResumeError(null);
    try {
      const res = await recruiterApplicationsApi.getApplicationResumeDownloadUrl(
        applicationId,
      );
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setResumeError(extractError(err));
    } finally {
      setDownloadingResume(false);
    }
  };

  const fullName = application
    ? [application.firstName, application.lastName].filter(Boolean).join(' ')
    : '';

  const sortedQuestions: JobScreeningQuestion[] = [
    ...(job?.screeningQuestions ?? []),
  ].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const answerMap = new Map(
    (application?.answers ?? []).map((ans) => [ans.questionId, ans]),
  );

  const sortedHistory = [...(application?.statusHistory ?? [])].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const sortedStages = [...(job?.hiringStages ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
  const stageNameMap = new Map(sortedStages.map((s) => [s.id, s.name]));
  const allowedNextStatuses = application
    ? (ALLOWED_STATUS_TRANSITIONS[application.status] ?? [])
    : [];
  const currentStageName = application?.currentStageId
    ? (stageNameMap.get(application.currentStageId) ?? application.currentStageId)
    : 'Not assigned';

  useEffect(() => {
    if (!application) return;
    const next = ALLOWED_STATUS_TRANSITIONS[application.status] ?? [];
    setSelectedStatus(next[0] ?? '');
    setSelectedStageId(application.currentStageId ?? '');
    setStatusNote('');
    setStatusError(null);
    setStatusSuccess(null);
    setIsConflictError(false);
  }, [application]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application || !selectedStatus || updatingStatus) return;

    setUpdatingStatus(true);
    setStatusError(null);
    setStatusSuccess(null);
    setIsConflictError(false);

    try {
      await recruiterApplicationsApi.updateApplicationStatus(application.id, {
        status: selectedStatus as RecruiterApplicationStatus,
        ...(selectedStageId ? { stageId: selectedStageId } : {}),
        ...(statusNote.trim() ? { note: statusNote.trim() } : {}),
      });
      setStatusSuccess('Application status updated.');
      await fetchDetail();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setIsConflictError(true);
        setStatusError(
          'This application was updated elsewhere. Please refresh to load the latest state.',
        );
      } else {
        setStatusError(extractError(err));
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  const badgeClass =
    (application && STATUS_BADGES[application.status]) ??
    'bg-slate-700/40 text-slate-300 border-slate-600/50';

  return (
    <JobsLayout>
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() =>
              navigate(
                application?.jobId
                  ? `/company/applications/job/${application.jobId}`
                  : '/company/applications',
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Applicants
          </button>

          <button
            type="button"
            onClick={() => void fetchDetail()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300 flex items-center justify-between gap-4">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void fetchDetail()}
              className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-semibold text-red-200 shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading application details...
          </div>
        ) : (
          !error &&
          application && (
            <>
              {/* Section A: Application Header */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-2xl font-bold text-white">
                        {fullName || 'Candidate profile unavailable'}
                      </h1>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                      >
                        {application.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {application.headline && (
                      <p className="text-sm text-slate-200">{application.headline}</p>
                    )}
                    {job?.title && (
                      <p className="text-xs text-[#10B981] font-medium">
                        Applied for: {job.title}
                      </p>
                    )}
                  </div>

                  <div className="text-xs text-slate-400 space-y-1 sm:text-right">
                    <div>
                      Application ID:{' '}
                      <span className="text-slate-200 font-mono">{application.id}</span>
                    </div>
                    <div className="inline-flex items-center gap-1 sm:justify-end">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      Submitted: {formatDateTime(application.submittedAt ?? application.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-400 pt-1">
                  {application.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-500" />
                      {application.email}
                    </span>
                  )}
                  {application.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      {application.location}
                    </span>
                  )}
                </div>
              </section>

              {/* Section B: Candidate Profile */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-5">
                <h2 className="text-base font-bold text-white border-b border-slate-800 pb-2">
                  Candidate Profile
                </h2>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Professional Summary
                  </h3>
                  <p className="text-sm text-slate-200 whitespace-pre-line">
                    {application.professionalSummary || 'No professional summary provided.'}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Skills
                  </h3>
                  {application.skills.length === 0 ? (
                    <p className="text-xs text-slate-400">No skills listed.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {application.skills.map((skill) => (
                        <span
                          key={skill.id}
                          className="px-2.5 py-1 rounded-lg bg-[#10141D] border border-slate-700/80 text-xs text-slate-200"
                        >
                          {skill.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 inline-flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5" />
                      Work Experience
                    </h3>
                    {application.experience.length === 0 ? (
                      <p className="text-xs text-slate-400">No work experience listed.</p>
                    ) : (
                      <ul className="space-y-3">
                        {application.experience.map((exp) => (
                          <li key={exp.id} className="text-xs space-y-0.5">
                            <p className="font-semibold text-slate-100">
                              {exp.jobTitle} — {exp.company}
                            </p>
                            <p className="text-slate-400">
                              {formatDate(exp.startDate)} –{' '}
                              {exp.isCurrent ? 'Present' : formatDate(exp.endDate)}
                              {exp.location ? ` • ${exp.location}` : ''}
                            </p>
                            {exp.description && (
                              <p className="text-slate-300 pt-0.5">{exp.description}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 inline-flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5" />
                      Education
                    </h3>
                    {application.education.length === 0 ? (
                      <p className="text-xs text-slate-400">No education listed.</p>
                    ) : (
                      <ul className="space-y-3">
                        {application.education.map((edu) => (
                          <li key={edu.id} className="text-xs space-y-0.5">
                            <p className="font-semibold text-slate-100">
                              {edu.degree}
                              {edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}
                            </p>
                            <p className="text-slate-400">
                              {edu.institution} • {formatDate(edu.startDate)} –{' '}
                              {edu.endDate ? formatDate(edu.endDate) : 'Present'}
                            </p>
                            {edu.grade && (
                              <p className="text-slate-300">Grade: {edu.grade}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {application.certifications.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 inline-flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      Certifications
                    </h3>
                    <ul className="space-y-2">
                      {application.certifications.map((cert) => (
                        <li key={cert.id} className="text-xs text-slate-200">
                          <span className="font-semibold">{cert.name}</span> —{' '}
                          <span className="text-slate-400">
                            {cert.issuingOrganization} ({formatDate(cert.issueDate)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Section C: Resume */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-[#10B981]" />
                    <div>
                      <h2 className="text-sm font-bold text-white">Resume</h2>
                      <p className="text-xs text-slate-300">
                        {application.resumeFileName || 'No resume attached'}
                      </p>
                    </div>
                  </div>
                  {application.resumeFileName && (
                    <button
                      type="button"
                      disabled={downloadingResume}
                      onClick={() => void handleDownloadResume()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {downloadingResume ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {downloadingResume ? 'Preparing...' : 'Download Resume'}
                    </button>
                  )}
                </div>
                {resumeError && (
                  <p className="text-xs text-red-400">{resumeError}</p>
                )}
              </section>

              {/* Section D: Cover Letter */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-2">
                <h2 className="text-base font-bold text-white">Cover Letter</h2>
                <p className="text-sm text-slate-200 whitespace-pre-line">
                  {application.coverLetter?.trim() || 'No cover letter provided.'}
                </p>
              </section>

              {/* Section E: Screening Questions & Answers */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
                <h2 className="text-base font-bold text-white">
                  Screening Questions & Answers
                </h2>
                {sortedQuestions.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No screening questions configured for this job.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {sortedQuestions.map((q) => {
                      const ans = q.id ? answerMap.get(q.id) : undefined;
                      const optionMap = new Map(
                        (q.options ?? []).map((o) => [o.id ?? o.label, o.label]),
                      );

                      let displayAnswer = 'Not answered';
                      if (ans) {
                        if (q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE') {
                          const labels = (ans.selectedOptionIds ?? []).map(
                            (optId) => optionMap.get(optId) ?? optId,
                          );
                          displayAnswer = labels.length > 0 ? labels.join(', ') : 'Not answered';
                        } else if (ans.answerText?.trim()) {
                          displayAnswer = ans.answerText;
                        }
                      }

                      return (
                        <div
                          key={q.id ?? q.question}
                          className="p-4 rounded-xl bg-[#10141D] border border-slate-800 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-white">{q.question}</p>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                              {q.type.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 whitespace-pre-line">
                            {displayAnswer}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Section E2: Hiring Pipeline */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-white">Hiring Pipeline</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400">
                      Current Stage:{' '}
                      <span className="text-white font-medium">{currentStageName}</span>
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${badgeClass}`}
                    >
                      {application.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                {sortedStages.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {sortedStages.map((stage, idx) => {
                      const currentIdx = application.currentStageId
                        ? sortedStages.findIndex((s) => s.id === application.currentStageId)
                        : -1;
                      const isCurrent = idx === currentIdx;
                      const isCompleted = currentIdx !== -1 && idx < currentIdx;

                      return (
                        <React.Fragment key={stage.id}>
                          <span
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                              isCurrent
                                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/50 font-semibold'
                                : isCompleted
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : 'bg-[#10141D] text-slate-400 border-slate-800'
                            }`}
                          >
                            {idx + 1}. {stage.name}
                          </span>
                          {idx < sortedStages.length - 1 && (
                            <span className="text-slate-600 text-xs">→</span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

                {statusError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex flex-wrap items-center justify-between gap-2">
                    <span>{statusError}</span>
                    {isConflictError && (
                      <button
                        type="button"
                        onClick={() => void fetchDetail()}
                        className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold"
                      >
                        Refresh
                      </button>
                    )}
                  </div>
                )}

                {statusSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                    {statusSuccess}
                  </div>
                )}

                {allowedNextStatuses.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    This application is in a terminal or draft state ({application.status.replace(/_/g, ' ')}) and cannot be transitioned further.
                  </p>
                ) : (
                  <form onSubmit={handleUpdateStatus} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="pipeline-status"
                          className="block text-xs font-medium text-slate-300 mb-1.5"
                        >
                          New Status
                        </label>
                        <select
                          id="pipeline-status"
                          value={selectedStatus}
                          disabled={updatingStatus}
                          onChange={(e) => setSelectedStatus(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#10141D] border border-slate-700/80 text-xs text-white focus:outline-none focus:border-[#10B981] disabled:opacity-50"
                        >
                          {allowedNextStatuses.map((s) => (
                            <option key={s} value={s}>
                              {s.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="pipeline-stage"
                          className="block text-xs font-medium text-slate-300 mb-1.5"
                        >
                          Hiring Stage (Optional)
                        </label>
                        <select
                          id="pipeline-stage"
                          value={selectedStageId}
                          disabled={updatingStatus || sortedStages.length === 0}
                          onChange={(e) => setSelectedStageId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#10141D] border border-slate-700/80 text-xs text-white focus:outline-none focus:border-[#10B981] disabled:opacity-50"
                        >
                          <option value="">
                            {sortedStages.length === 0
                              ? 'No hiring stages configured'
                              : 'Keep current stage'}
                          </option>
                          {sortedStages.map((stage) => (
                            <option key={stage.id} value={stage.id}>
                              {stage.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="pipeline-note"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Internal Note (Optional)
                      </label>
                      <textarea
                        id="pipeline-note"
                        rows={3}
                        maxLength={2000}
                        disabled={updatingStatus}
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="Add an internal note about this status or stage change..."
                        className="w-full px-3 py-2 rounded-xl bg-[#10141D] border border-slate-700/80 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#10B981] disabled:opacity-50"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={updatingStatus || !selectedStatus}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        {updatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Update Status
                      </button>
                    </div>
                  </form>
                )}
              </section>

              {/* Section F: Application Status History */}
              <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
                <h2 className="text-base font-bold text-white inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#10B981]" />
                  Status History
                </h2>
                {sortedHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">No status history recorded.</p>
                ) : (
                  <ol className="space-y-3 border-l border-slate-700 pl-4 ml-1.5">
                    {sortedHistory.map((item) => {
                      const fromStage = item.fromStageId
                        ? (stageNameMap.get(item.fromStageId) ?? item.fromStageId)
                        : null;
                      const toStage = item.toStageId
                        ? (stageNameMap.get(item.toStageId) ?? item.toStageId)
                        : null;
                      return (
                        <li key={item.id} className="text-xs space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white">
                              {item.fromStatus
                                ? `${item.fromStatus.replace(/_/g, ' ')} → ${item.toStatus.replace(/_/g, ' ')}`
                                : item.toStatus.replace(/_/g, ' ')}
                            </span>
                            {(fromStage || toStage) && (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                {fromStage && toStage && fromStage !== toStage
                                  ? `${fromStage} → ${toStage}`
                                  : (toStage ?? fromStage)}
                              </span>
                            )}
                            <span className="text-slate-500">
                              {formatDateTime(item.createdAt)}
                            </span>
                          </div>
                          {item.note && <p className="text-slate-300">{item.note}</p>}
                          <p className="text-[11px] text-slate-500">
                            Changed by: <span className="font-mono">{item.changedByUserId}</span>
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </>
          )
        )}
      </div>
    </JobsLayout>
  );
};
