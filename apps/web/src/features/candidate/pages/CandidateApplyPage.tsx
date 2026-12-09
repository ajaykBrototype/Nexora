import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  FileText,
  Loader2,
  Save,
  Send,
  User,
} from 'lucide-react';
import { CandidateLayout } from '../components/CandidateLayout';
import { applicationsApi } from '../api/applications.api';
import { candidateProfileApi } from '../api/candidateProfile.api';
import { jobsApi } from '@/features/jobs/services/jobsApi';
import type {
  CandidateProfile,
  ProfileCompletion,
} from '../types/candidateProfile.types';

type PublicJob = Awaited<ReturnType<typeof jobsApi.getPublicJobById>>;

function extractError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}

export const CandidateApplyPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const [searchParams] = useSearchParams();
  const queryApplicationId = searchParams.get('applicationId');
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const navState = routerLocation.state as {
    applicationDraft?: {
      selectedResumeId?: string;
      coverLetter?: string;
      answers?: Record<string, string>;
    };
  } | null;

  const [job, setJob] = useState<PublicJob | null>(null);
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [completion, setCompletion] = useState<ProfileCompletion | null>(null);
  const [selectedResumeId, setSelectedResumeId] = useState(
    navState?.applicationDraft?.selectedResumeId ?? '',
  );
  const [coverLetter, setCoverLetter] = useState(
    navState?.applicationDraft?.coverLetter ?? '',
  );
  const [answers, setAnswers] = useState<Record<string, string | string[]>>(
    navState?.applicationDraft?.answers ?? {},
  );
  const [questionErrors, setQuestionErrors] = useState<Record<string, string>>({});
  const questionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<string>('DRAFT');
  const isSubmitted = applicationStatus !== 'DRAFT' || submitSuccess;

  useEffect(() => {
    if (!jobId) return;
    setLoading(true);
    setError(null);
    Promise.all([
      jobsApi.getPublicJobById(jobId),
      candidateProfileApi.getMyProfile(),
      candidateProfileApi.getProfileCompletion(),
      queryApplicationId
        ? applicationsApi.getMyApplication(queryApplicationId).catch(() => null)
        : applicationsApi
            .getMyApplications()
            .then((apps) => apps.find((a) => a.jobId === jobId) ?? null)
            .catch(() => null),
    ])
      .then(([jobData, profileData, completionData, existingApp]) => {
        setJob(jobData);
        setProfile(profileData);
        setCompletion(completionData);

        if (existingApp) {
          setApplicationId(existingApp.id);
          setApplicationStatus(existingApp.status);
          if (!navState?.applicationDraft) {
            if (existingApp.resumeId) {
              setSelectedResumeId(existingApp.resumeId);
            }
            if (existingApp.coverLetter !== undefined && existingApp.coverLetter !== null) {
              setCoverLetter(existingApp.coverLetter);
            }
            if (existingApp.answers && existingApp.answers.length > 0) {
              const hydratedAnswers: Record<string, string | string[]> = {};
              const questionTypeMap = new Map(
                (jobData.screeningQuestions ?? []).map((q) => [q.id, q.type]),
              );
              for (const ans of existingApp.answers) {
                const qType = questionTypeMap.get(ans.questionId);
                if (qType === 'MULTIPLE_CHOICE') {
                  hydratedAnswers[ans.questionId] = ans.selectedOptionIds ?? [];
                } else if (qType === 'SINGLE_CHOICE') {
                  hydratedAnswers[ans.questionId] = ans.selectedOptionIds?.[0] ?? '';
                } else {
                  hydratedAnswers[ans.questionId] = ans.answerText ?? '';
                }
              }
              setAnswers(hydratedAnswers);
            }
          }
        } else if (!navState?.applicationDraft?.selectedResumeId) {
          const defaultResume =
            profileData.resumes.find((r) => r.isDefault) ?? profileData.resumes[0];
          if (defaultResume) {
            setSelectedResumeId(defaultResume.id);
          }
        }
      })
      .catch((err) => {
        setError(extractError(err));
      })
      .finally(() => setLoading(false));
  }, [jobId, queryApplicationId]);

  const isQuestionAnswered = (
    q: NonNullable<PublicJob['screeningQuestions']>[number],
    val: string | string[] | undefined,
  ): boolean => {
    if (q.type === 'MULTIPLE_CHOICE') {
      return Array.isArray(val) && val.length > 0;
    }
    return typeof val === 'string' && val.trim().length > 0;
  };

  const validateScreeningQuestions = (): boolean => {
    const questions = job?.screeningQuestions ?? [];
    const nextErrors: Record<string, string> = {};
    let firstInvalidId: string | null = null;

    for (const q of questions) {
      if (!q.isRequired) continue;
      const qId = q.id ?? q.question;
      const val = answers[qId];

      let errMsg = '';
      if (q.type === 'NUMBER') {
        const str = typeof val === 'string' ? val.trim() : '';
        if (!str || Number.isNaN(Number(str))) {
          errMsg = 'Please enter a valid number.';
        }
      } else if (q.type === 'YES_NO') {
        if (val !== 'YES' && val !== 'NO') {
          errMsg = 'Please select Yes or No.';
        }
      } else if (q.type === 'SINGLE_CHOICE') {
        const str = typeof val === 'string' ? val.trim() : '';
        const validOption = q.options?.some((opt) => (opt.id ?? opt.label) === str);
        if (!str || (q.options && q.options.length > 0 && !validOption)) {
          errMsg = 'Please select an option.';
        }
      } else if (q.type === 'MULTIPLE_CHOICE') {
        const arr = Array.isArray(val) ? val : [];
        const validCount = arr.filter((item) =>
          q.options && q.options.length > 0
            ? q.options.some((opt) => (opt.id ?? opt.label) === item)
            : item.trim().length > 0,
        ).length;
        if (validCount === 0) {
          errMsg = 'Please select at least one option.';
        }
      } else {
        const str = typeof val === 'string' ? val.trim() : '';
        if (!str) {
          errMsg = 'This question is required.';
        }
      }

      if (errMsg) {
        nextErrors[qId] = errMsg;
        if (!firstInvalidId) firstInvalidId = qId;
      }
    }

    setQuestionErrors(nextErrors);
    if (firstInvalidId) {
      questionRefs.current[firstInvalidId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return false;
    }
    return true;
  };

  const buildAnswersPayload = () => {
    const questions = job?.screeningQuestions ?? [];
    return questions
      .filter((q) => Boolean(q.id))
      .map((q) => {
        const qId = q.id as string;
        const val = answers[qId];
        if (q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE') {
          const selectedOptionIds = Array.isArray(val)
            ? val
            : typeof val === 'string' && val.trim()
              ? [val.trim()]
              : [];
          return { questionId: qId, selectedOptionIds };
        }
        return {
          questionId: qId,
          answerText: typeof val === 'string' ? val.trim() : '',
        };
      })
      .filter(
        (item) =>
          (item.selectedOptionIds && item.selectedOptionIds.length > 0) ||
          (item.answerText && item.answerText.length > 0),
      );
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobId || saving || submitting || isSubmitted) return;
    if (!selectedResumeId) {
      setError('Please select a resume before saving your draft.');
      return;
    }

    setSaving(true);
    setError(null);
    setDraftSaved(false);
    try {
      const answersPayload = buildAnswersPayload();
      if (applicationId) {
        const updated = await applicationsApi.updateDraft(applicationId, {
          resumeId: selectedResumeId,
          coverLetter: coverLetter.trim() || undefined,
          answers: answersPayload,
        });
        setApplicationStatus(updated.status);
      } else {
        const draft = await applicationsApi.createDraft({
          jobId,
          resumeId: selectedResumeId,
          coverLetter: coverLetter.trim() || undefined,
          answers: answersPayload,
        });
        setApplicationId(draft.id);
        setApplicationStatus(draft.status);
      }
      setDraftSaved(true);
      navigate('/candidate/dashboard', {
        state: {
          successMessage: 'Your application draft has been saved successfully.',
        },
      });
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitApplication = async () => {
    if (!jobId || saving || submitting || isSubmitted) return;
    setError(null);
    if (!isProfileReady) {
      setError('Please complete your basic profile before submitting.');
      return;
    }
    if (!selectedResumeId) {
      setError('Please select a resume before submitting.');
      return;
    }
    if (!validateScreeningQuestions()) {
      return;
    }

    setSubmitting(true);
    setDraftSaved(false);
    try {
      const answersPayload = buildAnswersPayload();
      let targetApplicationId = applicationId;

      if (!targetApplicationId) {
        const draft = await applicationsApi.createDraft({
          jobId,
          resumeId: selectedResumeId,
          coverLetter: coverLetter.trim() || undefined,
          answers: answersPayload,
        });
        targetApplicationId = draft.id;
        setApplicationId(draft.id);
        setApplicationStatus(draft.status);
      } else {
        await applicationsApi.updateDraft(targetApplicationId, {
          resumeId: selectedResumeId,
          coverLetter: coverLetter.trim() || undefined,
          answers: answersPayload,
        });
      }

      const submitted = await applicationsApi.submitApplication(targetApplicationId);
      setApplicationStatus(submitted.status || 'SUBMITTED');
      setSubmitSuccess(true);
      navigate('/candidate/dashboard', {
        state: {
          successMessage: 'Application submitted successfully.',
        },
      });
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedResume = profile?.resumes.find((r) => r.id === selectedResumeId);
  const missingBasicFields: string[] = [];
  if (!profile?.headline?.trim()) missingBasicFields.push('Professional Headline');
  if (!profile?.location?.trim()) missingBasicFields.push('Location');
  if (!profile?.phone || !/^\d{10}$/.test(profile.phone)) {
    missingBasicFields.push('10-digit Phone Number');
  }
  if (!profile?.professionalSummary?.trim()) {
    missingBasicFields.push('Professional Summary');
  }
  const isProfileReady = missingBasicFields.length === 0;

  const goToEditProfile = () => {
    navigate('/candidate/profile', {
      state: {
        returnTo: `/candidate/jobs/${jobId}/apply`,
        applicationDraft: {
          selectedResumeId,
          coverLetter,
          answers,
        },
      },
    });
  };

  return (
    <CandidateLayout>
      <div className="max-w-4xl mx-auto space-y-6 pb-12">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Apply for Position</h1>
            <p className="text-sm text-slate-400">
              Review your profile, choose a resume, and save your application draft.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/candidate/jobs/${jobId}`)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Job
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {draftSaved && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Your application draft has been saved successfully.
          </div>
        )}

        {applicationId && applicationStatus !== 'DRAFT' && !submitSuccess && (
          <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 px-4 py-3 text-sm text-blue-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            You have already submitted an application for this job (Status:{' '}
            <span className="font-semibold">{applicationStatus.replace(/_/g, ' ')}</span>).
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading application details...
          </div>
        ) : (
          job &&
          profile && (
            <form onSubmit={handleSaveDraft} className="space-y-6">
              {/* Job Summary */}
              <section className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <Briefcase className="w-4 h-4 text-[#10B981]" />
                  <h2>Job Information</h2>
                </div>
                <p className="text-lg font-bold text-white">{job.title}</p>
                <p className="text-xs text-slate-400">
                  {job.category?.name || 'General'}
                  {job.department ? ` • ${job.department}` : ''} •{' '}
                  {job.employmentType.replace(/_/g, ' ')} • {job.workMode}
                </p>
              </section>

              {/* Candidate Profile Confirmation */}
              <section className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <User className="w-4 h-4 text-[#10B981]" />
                    <h2>Candidate Profile (Read-Only)</h2>
                    {completion && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#10B981]">
                        {completion.completionPercentage}% Complete
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={goToEditProfile}
                    className="text-xs font-semibold text-[#10B981] hover:underline"
                  >
                    Edit Profile
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                  <div>
                    <span className="text-slate-500">Headline:</span>{' '}
                    {profile.headline || 'Not set'}
                  </div>
                  <div>
                    <span className="text-slate-500">Location:</span>{' '}
                    {profile.location || 'Not set'}
                  </div>
                  <div>
                    <span className="text-slate-500">Phone:</span>{' '}
                    {profile.phone || 'Not set'}
                  </div>
                </div>
                {!isProfileReady && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-300">
                    Complete required profile fields before saving a draft:{' '}
                    {missingBasicFields.join(', ')}.
                  </div>
                )}
              </section>

              {/* Resume Selection */}
              <section className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <FileText className="w-4 h-4 text-[#10B981]" />
                    <h2>Select Resume *</h2>
                  </div>
                  <button
                    type="button"
                    onClick={goToEditProfile}
                    className="text-xs font-semibold text-[#10B981] hover:underline"
                  >
                    Manage Resumes
                  </button>
                </div>
                {profile.resumes.length === 0 ? (
                  <p className="text-xs text-amber-300">
                    No resumes found. Please upload a PDF resume in My Profile first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {profile.resumes.map((r) => (
                      <label
                        key={r.id}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm cursor-pointer ${
                          selectedResumeId === r.id
                            ? 'bg-emerald-500/10 border-[#10B981]'
                            : 'bg-[#10141D] border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="resumeId"
                            value={r.id}
                            disabled={isSubmitted}
                            checked={selectedResumeId === r.id}
                            onChange={() => setSelectedResumeId(r.id)}
                          />
                          <span className="text-slate-100 font-medium">{r.fileName}</span>
                        </div>
                        {r.isDefault && (
                          <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-[#10B981]">
                            Default
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </section>

              {/* Cover Letter */}
              <section className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-2">
                <label className="block text-sm font-semibold text-white">
                  Cover Letter (Optional)
                </label>
                <textarea
                  rows={4}
                  disabled={isSubmitted}
                  className="w-full rounded-xl bg-[#10141D] border border-slate-700/80 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[#10B981] disabled:opacity-60"
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                />
              </section>

              {/* Screening Questions */}
              {job.screeningQuestions && job.screeningQuestions.length > 0 && (
                <section className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
                  <h2 className="text-sm font-semibold text-white">Screening Questions</h2>
                  {job.screeningQuestions.map((q) => {
                    const qId = q.id ?? q.question;
                    const err = questionErrors[qId];
                    const currentVal = answers[qId];
                    const clearError = () => {
                      if (err) {
                        setQuestionErrors((prev) => {
                          const next = { ...prev };
                          delete next[qId];
                          return next;
                        });
                      }
                    };

                    return (
                      <div
                        key={qId}
                        ref={(el) => {
                          questionRefs.current[qId] = el;
                        }}
                        className="space-y-1.5"
                      >
                        <label className="block text-xs font-medium text-slate-300">
                          {q.question} {q.isRequired && <span className="text-red-400">*</span>}
                        </label>

                        {q.type === 'YES_NO' ? (
                          <div className="flex items-center gap-4 pt-1">
                            {(['YES', 'NO'] as const).map((opt) => (
                              <label
                                key={opt}
                                className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer"
                              >
                                <input
                                  type="radio"
                                  name={`question-${qId}`}
                                  value={opt}
                                  disabled={isSubmitted}
                                  checked={currentVal === opt}
                                  onChange={() => {
                                    setAnswers((prev) => ({ ...prev, [qId]: opt }));
                                    clearError();
                                  }}
                                />
                                {opt === 'YES' ? 'Yes' : 'No'}
                              </label>
                            ))}
                          </div>
                        ) : q.type === 'SINGLE_CHOICE' && q.options && q.options.length > 0 ? (
                          <div className="space-y-2 pt-1">
                            {q.options.map((opt) => {
                              const optVal = opt.id ?? opt.label;
                              return (
                                <label
                                  key={optVal}
                                  className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer"
                                >
                                  <input
                                    type="radio"
                                    name={`question-${qId}`}
                                    value={optVal}
                                    disabled={isSubmitted}
                                    checked={currentVal === optVal}
                                    onChange={() => {
                                      setAnswers((prev) => ({ ...prev, [qId]: optVal }));
                                      clearError();
                                    }}
                                  />
                                  {opt.label}
                                </label>
                              );
                            })}
                          </div>
                        ) : q.type === 'MULTIPLE_CHOICE' && q.options && q.options.length > 0 ? (
                          <div className="space-y-2 pt-1">
                            {q.options.map((opt) => {
                              const optVal = opt.id ?? opt.label;
                              const selectedArr = Array.isArray(currentVal) ? currentVal : [];
                              const checked = selectedArr.includes(optVal);
                              return (
                                <label
                                  key={optVal}
                                  className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    disabled={isSubmitted}
                                    checked={checked}
                                    onChange={(e) => {
                                      const nextArr = e.target.checked
                                        ? [...selectedArr, optVal]
                                        : selectedArr.filter((v) => v !== optVal);
                                      setAnswers((prev) => ({ ...prev, [qId]: nextArr }));
                                      clearError();
                                    }}
                                  />
                                  {opt.label}
                                </label>
                              );
                            })}
                          </div>
                        ) : (
                          <input
                            type={q.type === 'NUMBER' ? 'number' : 'text'}
                            disabled={isSubmitted}
                            className={`w-full rounded-lg bg-[#10141D] border px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[#10B981] disabled:opacity-60 ${
                              err ? 'border-red-500/70' : 'border-slate-700/80'
                            }`}
                            value={typeof currentVal === 'string' ? currentVal : ''}
                            onChange={(e) => {
                              setAnswers((prev) => ({ ...prev, [qId]: e.target.value }));
                              clearError();
                            }}
                          />
                        )}

                        {err && <p className="text-xs text-red-400">{err}</p>}
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Review & Save Draft */}
              <section className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
                <h2 className="text-sm font-semibold text-white">Review Application</h2>
                <div className="text-xs text-slate-300 space-y-1">
                  <div>
                    <span className="text-slate-500">Position:</span> {job.title}
                  </div>
                  <div>
                    <span className="text-slate-500">Profile Completion:</span>{' '}
                    {completion ? `${completion.completionPercentage}%` : '—'}
                  </div>
                  <div>
                    <span className="text-slate-500">Selected Resume:</span>{' '}
                    {selectedResume?.fileName || 'None selected'}
                  </div>
                  <div>
                    <span className="text-slate-500">Cover Letter:</span>{' '}
                    {coverLetter.trim() ? 'Provided' : 'None'}
                  </div>
                  {job.screeningQuestions && job.screeningQuestions.length > 0 && (
                    <div>
                      <span className="text-slate-500">Screening Questions:</span>{' '}
                      {
                        job.screeningQuestions.filter((q) =>
                          isQuestionAnswered(q, answers[q.id ?? q.question]),
                        ).length
                      }
                      /{job.screeningQuestions.length} answered
                    </div>
                  )}
                </div>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving || submitting || isSubmitted || !selectedResumeId || !isProfileReady}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold px-5 py-2.5 text-sm transition-colors disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {saving ? 'Saving Draft...' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    disabled={saving || submitting || isSubmitted || !selectedResumeId || !isProfileReady}
                    onClick={handleSubmitApplication}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] font-semibold px-5 py-2.5 text-sm transition-colors disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    {submitting
                      ? 'Submitting...'
                      : isSubmitted
                        ? 'Submitted'
                        : 'Submit Application'}
                  </button>
                </div>
              </section>
            </form>
          )
        )}
      </div>
    </CandidateLayout>
  );
};
