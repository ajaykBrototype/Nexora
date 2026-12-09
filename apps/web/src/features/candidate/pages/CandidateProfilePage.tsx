import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Save,
  Sliders,
  Star,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import axios from 'axios';
import { CandidateLayout } from '../components/CandidateLayout';
import { candidateProfileApi } from '../api/candidateProfile.api';
import type {
  CandidateProfile,
  EmploymentType,
  ProficiencyLevel,
  ProfileCompletion,
  WorkMode,
} from '../types/candidateProfile.types';

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}

function normalizeExternalUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export const CandidateProfilePage: React.FC = () => {
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const navState = routerLocation.state as {
    returnTo?: string;
    applicationDraft?: {
      selectedResumeId?: string;
      coverLetter?: string;
      answers?: Record<string, string>;
    };
  } | null;

  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [completion, setCompletion] = useState<ProfileCompletion | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savingAll, setSavingAll] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const [saveAllStatus, setSaveAllStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Basic Profile draft
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');

  // Preferences draft
  const [desiredJobTitle, setDesiredJobTitle] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [workMode, setWorkMode] = useState<WorkMode>('ANY');
  const [expectedSalaryMin, setExpectedSalaryMin] = useState('');
  const [expectedSalaryMax, setExpectedSalaryMax] = useState('');
  const [noticePeriodDays, setNoticePeriodDays] = useState('');
  const [availableToWork, setAvailableToWork] = useState(true);

  // Skill form
  const [skillName, setSkillName] = useState('');
  const [skillProficiency, setSkillProficiency] = useState<ProficiencyLevel>('INTERMEDIATE');
  const [skillYears, setSkillYears] = useState('');

  // Experience form
  const [expCompany, setExpCompany] = useState('');
  const [expPosition, setExpPosition] = useState('');
  const [expType, setExpType] = useState<EmploymentType>('FULL_TIME');
  const [expLocation, setExpLocation] = useState('');
  const [expStartDate, setExpStartDate] = useState('');
  const [expEndDate, setExpEndDate] = useState('');
  const [expCurrent, setExpCurrent] = useState(false);
  const [expDescription, setExpDescription] = useState('');
  const [editingExpId, setEditingExpId] = useState<string | null>(null);

  // Education form
  const [eduInstitution, setEduInstitution] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduField, setEduField] = useState('');
  const [eduStartDate, setEduStartDate] = useState('');
  const [eduEndDate, setEduEndDate] = useState('');
  const [eduCurrent, setEduCurrent] = useState(false);
  const [eduGrade, setEduGrade] = useState('');
  const [editingEduId, setEditingEduId] = useState<string | null>(null);

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projDescription, setProjDescription] = useState('');
  const [projUrl, setProjUrl] = useState('');
  const [projRepoUrl, setProjRepoUrl] = useState('');
  const [projTechs, setProjTechs] = useState('');
  const [projStartDate, setProjStartDate] = useState('');
  const [projEndDate, setProjEndDate] = useState('');
  const [editingProjId, setEditingProjId] = useState<string | null>(null);

  // Certification form
  const [certName, setCertName] = useState('');
  const [certOrg, setCertOrg] = useState('');
  const [certIssueDate, setCertIssueDate] = useState('');
  const [certExpiryDate, setCertExpiryDate] = useState('');
  const [certUrl, setCertUrl] = useState('');
  const [editingCertId, setEditingCertId] = useState<string | null>(null);

  const syncDraftForms = (data: CandidateProfile) => {
    setHeadline(data.headline ?? '');
    setSummary(data.professionalSummary ?? '');
    setPhone(data.phone ?? '');
    setLocation(data.location ?? '');

    if (data.preferences) {
      setDesiredJobTitle(data.preferences.desiredJobTitle ?? '');
      setPreferredLocation(data.preferences.preferredLocation ?? '');
      setWorkMode(data.preferences.workMode);
      setExpectedSalaryMin(
        data.preferences.expectedSalaryMin != null ? String(data.preferences.expectedSalaryMin) : '',
      );
      setExpectedSalaryMax(
        data.preferences.expectedSalaryMax != null ? String(data.preferences.expectedSalaryMax) : '',
      );
      setNoticePeriodDays(
        data.preferences.noticePeriodDays != null ? String(data.preferences.noticePeriodDays) : '',
      );
      setAvailableToWork(data.preferences.availableToWork);
    }
  };

  const refreshProfile = useCallback(async (syncDrafts = false) => {
    try {
      const [prof, comp] = await Promise.all([
        candidateProfileApi.getMyProfile(),
        candidateProfileApi.getProfileCompletion(),
      ]);
      setProfile(prof);
      setCompletion(comp);
      if (syncDrafts) {
        syncDraftForms(prof);
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setProfile(null);
        setCompletion(null);
      } else {
        throw err;
      }
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await refreshProfile(true);
      } catch (err) {
        setSectionErrors((prev) => ({ ...prev, global: extractErrorMessage(err) }));
      } finally {
        setInitialLoading(false);
      }
    })();
  }, [refreshProfile]);

  const clearSectionError = (section: string) => {
    setSectionErrors((prev) => {
      if (!prev[section]) return prev;
      const next = { ...prev };
      delete next[section];
      return next;
    });
  };

  const runSectionAction = async (section: string, fn: () => Promise<void>) => {
    setBusy(true);
    clearSectionError(section);
    try {
      await fn();
      await refreshProfile(false);
    } catch (err) {
      setSectionErrors((prev) => ({ ...prev, [section]: extractErrorMessage(err) }));
    } finally {
      setBusy(false);
    }
  };

  const validateBasicField = (field: 'headline' | 'location' | 'phone' | 'summary', value: string): string => {
    const trimmed = value.trim();
    if (field === 'headline') {
      return trimmed ? '' : 'Professional headline is required.';
    }
    if (field === 'location') {
      return trimmed ? '' : 'Location is required.';
    }
    if (field === 'phone') {
      return /^\d{10}$/.test(value) ? '' : 'Enter a valid 10-digit phone number.';
    }
    if (field === 'summary') {
      if (!trimmed) return 'Professional summary is required.';
      if (trimmed.length < 20) return 'Professional summary must be at least 20 characters.';
      return '';
    }
    return '';
  };

  const handleSaveAllChanges = async () => {
    if (savingAll || busy) return;
    setSavingAll(true);
    setSaveAllStatus(null);
    setSectionErrors({});
    const errors: Record<string, string> = {};

    const headlineErr = validateBasicField('headline', headline);
    const locationErr = validateBasicField('location', location);
    const phoneErr = validateBasicField('phone', phone);
    const summaryErr = validateBasicField('summary', summary);
    if (headlineErr) errors.headline = headlineErr;
    if (locationErr) errors.location = locationErr;
    if (phoneErr) errors.phone = phoneErr;
    if (summaryErr) errors.summary = summaryErr;

    const min = expectedSalaryMin ? Number(expectedSalaryMin) : null;
    const max = expectedSalaryMax ? Number(expectedSalaryMax) : null;
    if (min !== null && max !== null && min > max) {
      errors.expectedSalaryMin = 'Minimum salary cannot exceed maximum salary.';
    }
    if (noticePeriodDays && Number(noticePeriodDays) < 0) {
      errors.noticePeriodDays = 'Notice period cannot be negative.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSaveAllStatus({ type: 'error', message: 'Please fix the highlighted validation errors.' });
      setSavingAll(false);
      return;
    }

    setFieldErrors({});
    try {
      const profilePayload = {
        headline: headline.trim(),
        summary: summary.trim(),
        phone: phone.trim(),
        location: location.trim(),
      };
      if (profile) {
        await candidateProfileApi.updateMyProfile(profilePayload);
      } else {
        await candidateProfileApi.createProfile(profilePayload);
      }

      await candidateProfileApi.upsertPreferences({
        desiredJobTitle: desiredJobTitle.trim() || null,
        preferredLocation: preferredLocation.trim() || null,
        workMode,
        expectedSalaryMin: min,
        expectedSalaryMax: max,
        noticePeriodDays: noticePeriodDays ? Number(noticePeriodDays) : null,
        availableToWork,
      });

      await refreshProfile(true);
      if (navState?.returnTo) {
        navigate(navState.returnTo, {
          replace: true,
          state: { applicationDraft: navState.applicationDraft },
        });
        return;
      }
      setSaveAllStatus({ type: 'success', message: 'Changes saved successfully' });
      setTimeout(() => {
        setSaveAllStatus((prev) =>
          prev?.type === 'success' ? null : prev,
        );
      }, 3000);
    } catch (err) {
      setSaveAllStatus({ type: 'error', message: extractErrorMessage(err) });
    } finally {
      setSavingAll(false);
    }
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) {
      setFieldErrors((prev) => ({ ...prev, skillName: 'Skill name is required.' }));
      return;
    }
    setFieldErrors((prev) => ({ ...prev, skillName: '' }));
    void runSectionAction('skills', async () => {
      await candidateProfileApi.addSkill({
        name: skillName.trim(),
        proficiency: skillProficiency,
        yearsOfExperience: skillYears ? Number(skillYears) : undefined,
      });
      setSkillName('');
      setSkillYears('');
    });
  };

  const resetExpForm = () => {
    setEditingExpId(null);
    setExpCompany('');
    setExpPosition('');
    setExpType('FULL_TIME');
    setExpLocation('');
    setExpStartDate('');
    setExpEndDate('');
    setExpCurrent(false);
    setExpDescription('');
  };

  const handleSaveExperience = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!expCompany.trim()) errs.expCompany = 'Company is required.';
    if (!expPosition.trim()) errs.expPosition = 'Position is required.';
    if (!expStartDate) errs.expStartDate = 'Start date is required.';
    if (!expCurrent && !expEndDate) errs.expEndDate = 'End date is required.';
    if (expStartDate && !expCurrent && expEndDate && expStartDate > expEndDate) {
      errs.expEndDate = 'End date cannot be earlier than start date.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      return;
    }
    setFieldErrors((prev) => ({
      ...prev,
      expCompany: '',
      expPosition: '',
      expStartDate: '',
      expEndDate: '',
    }));

    void runSectionAction('experience', async () => {
      const payload = {
        company: expCompany.trim(),
        position: expPosition.trim(),
        employmentType: expType,
        location: expLocation.trim() || undefined,
        startDate: expStartDate,
        endDate: expCurrent ? undefined : expEndDate || undefined,
        currentlyWorking: expCurrent,
        description: expDescription.trim() || undefined,
      };
      if (editingExpId) {
        await candidateProfileApi.updateExperience(editingExpId, {
          ...payload,
          location: expLocation.trim() || null,
          description: expDescription.trim() || null,
        });
      } else {
        await candidateProfileApi.addExperience(payload);
      }
      resetExpForm();
    });
  };

  const resetEduForm = () => {
    setEditingEduId(null);
    setEduInstitution('');
    setEduDegree('');
    setEduField('');
    setEduStartDate('');
    setEduEndDate('');
    setEduCurrent(false);
    setEduGrade('');
  };

  const handleSaveEducation = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!eduInstitution.trim()) errs.eduInstitution = 'Institution is required.';
    if (!eduDegree.trim()) errs.eduDegree = 'Degree is required.';
    if (!eduStartDate) errs.eduStartDate = 'Start date is required.';
    if (!eduCurrent && !eduEndDate) errs.eduEndDate = 'End date is required.';
    if (!eduGrade.trim()) errs.eduGrade = 'Grade / CGPA is required.';
    if (eduStartDate && !eduCurrent && eduEndDate && eduStartDate > eduEndDate) {
      errs.eduEndDate = 'End date cannot be earlier than start date.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      return;
    }
    setFieldErrors((prev) => ({
      ...prev,
      eduInstitution: '',
      eduDegree: '',
      eduStartDate: '',
      eduEndDate: '',
      eduGrade: '',
    }));

    void runSectionAction('education', async () => {
      const payload = {
        institution: eduInstitution.trim(),
        degree: eduDegree.trim(),
        fieldOfStudy: eduField.trim() || undefined,
        startDate: eduStartDate,
        endDate: eduCurrent ? undefined : eduEndDate,
        currentlyStudying: eduCurrent,
        grade: eduGrade.trim(),
      };
      if (editingEduId) {
        await candidateProfileApi.updateEducation(editingEduId, {
          ...payload,
          fieldOfStudy: eduField.trim() || null,
        });
      } else {
        await candidateProfileApi.addEducation(payload);
      }
      resetEduForm();
    });
  };

  const resetProjForm = () => {
    setEditingProjId(null);
    setProjTitle('');
    setProjDescription('');
    setProjUrl('');
    setProjRepoUrl('');
    setProjTechs('');
    setProjStartDate('');
    setProjEndDate('');
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!projTitle.trim()) errs.projTitle = 'Project title is required.';
    if (!projRepoUrl.trim()) errs.projRepoUrl = 'Repository URL is required.';
    if (projStartDate && projEndDate && projStartDate > projEndDate) {
      errs.projEndDate = 'End date cannot be earlier than start date.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      return;
    }
    setFieldErrors((prev) => ({
      ...prev,
      projTitle: '',
      projRepoUrl: '',
      projEndDate: '',
    }));

    void runSectionAction('projects', async () => {
      const technologies = projTechs
        ? projTechs.split(',').map((t) => t.trim()).filter(Boolean)
        : [];
      const normalizedProjectUrl = normalizeExternalUrl(projUrl);
      const normalizedRepoUrl = normalizeExternalUrl(projRepoUrl) ?? projRepoUrl.trim();
      if (editingProjId) {
        await candidateProfileApi.updateProject(editingProjId, {
          title: projTitle.trim(),
          description: projDescription.trim() || null,
          projectUrl: normalizedProjectUrl,
          repositoryUrl: normalizedRepoUrl,
          technologies,
          startDate: projStartDate || null,
          endDate: projEndDate || null,
        });
      } else {
        await candidateProfileApi.addProject({
          title: projTitle.trim(),
          description: projDescription.trim() || undefined,
          projectUrl: normalizedProjectUrl ?? undefined,
          repositoryUrl: normalizedRepoUrl,
          technologies: technologies.length > 0 ? technologies : undefined,
          startDate: projStartDate || undefined,
          endDate: projEndDate || undefined,
        });
      }
      resetProjForm();
    });
  };

  const resetCertForm = () => {
    setEditingCertId(null);
    setCertName('');
    setCertOrg('');
    setCertIssueDate('');
    setCertExpiryDate('');
    setCertUrl('');
  };

  const handleSaveCertification = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!certName.trim()) errs.certName = 'Certification name is required.';
    if (!certOrg.trim()) errs.certOrg = 'Issuing organization is required.';
    if (certIssueDate && certExpiryDate && certIssueDate > certExpiryDate) {
      errs.certExpiryDate = 'Expiry date cannot be earlier than issue date.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      return;
    }
    setFieldErrors((prev) => ({
      ...prev,
      certName: '',
      certOrg: '',
      certExpiryDate: '',
    }));

    void runSectionAction('certifications', async () => {
      if (editingCertId) {
        await candidateProfileApi.updateCertification(editingCertId, {
          name: certName.trim(),
          issuingOrganization: certOrg.trim(),
          issueDate: certIssueDate || null,
          expiryDate: certExpiryDate || null,
          credentialUrl: certUrl.trim() || null,
        });
      } else {
        await candidateProfileApi.addCertification({
          name: certName.trim(),
          issuingOrganization: certOrg.trim(),
          issueDate: certIssueDate || undefined,
          expiryDate: certExpiryDate || undefined,
          credentialUrl: certUrl.trim() || undefined,
        });
      }
      resetCertForm();
    });
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setSectionErrors((prev) => ({ ...prev, resumes: 'Only PDF files are allowed.' }));
      return;
    }
    if (file.size <= 0 || file.size > MAX_RESUME_SIZE_BYTES) {
      setSectionErrors((prev) => ({
        ...prev,
        resumes: 'Resume file size must be between 1 byte and 5 MB.',
      }));
      return;
    }

    await runSectionAction('resumes', async () => {
      const initiated = await candidateProfileApi.initiateResumeUpload({
        fileName: file.name,
        mimeType: 'application/pdf',
        fileSize: file.size,
      });
      await candidateProfileApi.uploadToPresignedS3(initiated.uploadUrl, initiated.fields, file);
      await candidateProfileApi.completeResumeUpload(initiated.sessionId);
    });
  };

  const handleDownloadResume = async (resumeId: string, fileName: string) => {
    clearSectionError('resumes');
    try {
      const { downloadUrl } = await candidateProfileApi.getResumeDownloadUrl(resumeId);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setSectionErrors((prev) => ({ ...prev, resumes: extractErrorMessage(err) }));
    }
  };

  const inputClass = (field?: string) =>
    `w-full rounded-lg bg-[#10141D] border ${
      field && fieldErrors[field] ? 'border-red-500' : 'border-slate-700/80'
    } px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[#10B981] [color-scheme:dark]`;
  const labelClass = 'block text-xs font-medium text-slate-300 mb-1';
  const cardClass = 'rounded-xl bg-[#171D27] border border-slate-800/80 p-5 space-y-4';
  const btnPrimary =
    'inline-flex items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] font-semibold px-4 py-2 text-sm transition-colors disabled:opacity-50';

  const renderFieldError = (field: string) =>
    fieldErrors[field] ? (
      <p className="mt-1 text-xs text-red-400">{fieldErrors[field]}</p>
    ) : null;

  const renderSectionError = (section: string) =>
    sectionErrors[section] ? (
      <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-300">
        {sectionErrors[section]}
      </div>
    ) : null;

  return (
    <CandidateLayout>
      <div className="max-w-5xl mx-auto p-6 pb-24 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">My Profile</h1>
            <p className="text-sm text-slate-400">
              Manage your candidate profile, experience, skills, preferences, and resumes.
            </p>
          </div>
          {(busy || savingAll) && <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />}
        </div>

        {renderSectionError('global')}

        {initialLoading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading profile...
          </div>
        ) : (
          <>
            {completion && (
              <section className={cardClass}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-white">Profile Completion</h2>
                    <p className="text-xs text-slate-400">
                      {completion.isComplete
                        ? 'Your profile is 100% complete.'
                        : `Missing: ${completion.missingSections.join(', ')}`}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-[#10B981]">
                    {completion.completionPercentage}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#10141D] overflow-hidden">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-300"
                    style={{ width: `${completion.completionPercentage}%` }}
                  />
                </div>
              </section>
            )}

            {/* Basic Profile */}
            <section className={cardClass}>
              <div className="flex items-center gap-2 text-white font-semibold">
                <User className="w-4 h-4 text-[#10B981]" />
                <h2>Basic Profile</h2>
              </div>
              {renderSectionError('basicProfile')}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Professional Headline *</label>
                  <input
                    className={inputClass('headline')}
                    placeholder="e.g. Full Stack Developer"
                    value={headline}
                    onChange={(e) => {
                      setHeadline(e.target.value);
                      if (fieldErrors.headline) {
                        setFieldErrors((prev) => ({ ...prev, headline: '' }));
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        headline: validateBasicField('headline', headline),
                      }))
                    }
                  />
                  {renderFieldError('headline')}
                </div>
                <div>
                  <label className={labelClass}>Location *</label>
                  <input
                    className={inputClass('location')}
                    placeholder="e.g. Bengaluru, India"
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      if (fieldErrors.location) {
                        setFieldErrors((prev) => ({ ...prev, location: '' }));
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        location: validateBasicField('location', location),
                      }))
                    }
                  />
                  {renderFieldError('location')}
                </div>
                <div>
                  <label className={labelClass}>Phone Number *</label>
                  <input
                    className={inputClass('phone')}
                    placeholder="10-digit mobile number"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({ ...prev, phone: '' }));
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        phone: validateBasicField('phone', phone),
                      }))
                    }
                  />
                  {renderFieldError('phone')}
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Professional Summary *</label>
                  <textarea
                    className={inputClass('summary')}
                    rows={3}
                    placeholder="Summarize your experience and key skills (min 20 characters)"
                    value={summary}
                    onChange={(e) => {
                      setSummary(e.target.value);
                      if (fieldErrors.summary) {
                        setFieldErrors((prev) => ({ ...prev, summary: '' }));
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        summary: validateBasicField('summary', summary),
                      }))
                    }
                  />
                  {renderFieldError('summary')}
                </div>
              </div>
            </section>

            {profile && (
              <>
                {/* Job Preferences */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <Sliders className="w-4 h-4 text-[#10B981]" />
                    <h2>Job Preferences</h2>
                  </div>
                  {renderSectionError('preferences')}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className={labelClass}>Desired Job Title</label>
                      <input
                        className={inputClass()}
                        value={desiredJobTitle}
                        onChange={(e) => setDesiredJobTitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Preferred Location</label>
                      <input
                        className={inputClass()}
                        value={preferredLocation}
                        onChange={(e) => setPreferredLocation(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Work Mode</label>
                      <select
                        className={inputClass()}
                        value={workMode}
                        onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                      >
                        <option value="ANY">Any Work Mode</option>
                        <option value="REMOTE">Remote</option>
                        <option value="HYBRID">Hybrid</option>
                        <option value="ONSITE">Onsite</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Min Expected Salary</label>
                      <input
                        type="number"
                        min={0}
                        className={inputClass('expectedSalaryMin')}
                        value={expectedSalaryMin}
                        onChange={(e) => setExpectedSalaryMin(e.target.value)}
                      />
                      {renderFieldError('expectedSalaryMin')}
                    </div>
                    <div>
                      <label className={labelClass}>Max Expected Salary</label>
                      <input
                        type="number"
                        min={0}
                        className={inputClass()}
                        value={expectedSalaryMax}
                        onChange={(e) => setExpectedSalaryMax(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Notice Period (days)</label>
                      <input
                        type="number"
                        min={0}
                        className={inputClass('noticePeriodDays')}
                        value={noticePeriodDays}
                        onChange={(e) => setNoticePeriodDays(e.target.value)}
                      />
                      {renderFieldError('noticePeriodDays')}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-3">
                      <input
                        type="checkbox"
                        checked={availableToWork}
                        onChange={(e) => setAvailableToWork(e.target.checked)}
                      />
                      Available to work
                    </label>
                  </div>
                </section>

                {/* Resumes */}
                <section className={cardClass}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <FileText className="w-4 h-4 text-[#10B981]" />
                      <h2>Resumes ({profile.resumes.length}/5)</h2>
                    </div>
                    <label className={`${btnPrimary} cursor-pointer`}>
                      <Upload className="w-4 h-4" />
                      Upload PDF (max 5 MB)
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        disabled={busy || profile.resumes.length >= 5}
                        onChange={(e) => void handleResumeUpload(e)}
                      />
                    </label>
                  </div>
                  {renderSectionError('resumes')}
                  <div className="space-y-2">
                    {profile.resumes.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-lg bg-[#10141D] border border-slate-800 px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-slate-100 font-medium">{r.fileName}</span>
                          {r.isDefault && (
                            <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-[#10B981]">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {!r.isDefault && (
                            <button
                              type="button"
                              onClick={() =>
                                void runSectionAction('resumes', () =>
                                  candidateProfileApi.setDefaultResume(r.id).then(() => undefined),
                                )
                              }
                              className="p-1.5 text-slate-400 hover:text-[#10B981]"
                              title="Set as default"
                            >
                              <Star className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDownloadResume(r.id, r.fileName)}
                            className="p-1.5 text-slate-400 hover:text-white"
                            title="Download"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runSectionAction('resumes', () =>
                                candidateProfileApi.deleteResume(r.id),
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Skills */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <Plus className="w-4 h-4 text-[#10B981]" />
                    <h2>Skills</h2>
                  </div>
                  {renderSectionError('skills')}
                  <form onSubmit={handleAddSkill} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
                    <div>
                      <label className={labelClass}>Skill Name *</label>
                      <input
                        className={inputClass('skillName')}
                        value={skillName}
                        onChange={(e) => setSkillName(e.target.value)}
                      />
                      {renderFieldError('skillName')}
                    </div>
                    <div>
                      <label className={labelClass}>Proficiency</label>
                      <select
                        className={inputClass()}
                        value={skillProficiency}
                        onChange={(e) => setSkillProficiency(e.target.value as ProficiencyLevel)}
                      >
                        <option value="BEGINNER">Beginner</option>
                        <option value="INTERMEDIATE">Intermediate</option>
                        <option value="ADVANCED">Advanced</option>
                        <option value="EXPERT">Expert</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Years of Experience</label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        className={inputClass()}
                        value={skillYears}
                        onChange={(e) => setSkillYears(e.target.value)}
                      />
                    </div>
                    <div className="pt-5">
                      <button type="submit" disabled={busy} className={btnPrimary}>
                        Add Skill
                      </button>
                    </div>
                  </form>
                  <div className="flex flex-wrap gap-2">
                    {profile.skills.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-2 rounded-full bg-[#10141D] border border-slate-700 px-3 py-1 text-xs text-slate-200"
                      >
                        {s.name}
                        <button
                          type="button"
                          onClick={() =>
                            void runSectionAction('skills', () => candidateProfileApi.deleteSkill(s.id))
                          }
                          className="text-slate-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </section>

                {/* Experience */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <Briefcase className="w-4 h-4 text-[#10B981]" />
                    <h2>Experience</h2>
                  </div>
                  {renderSectionError('experience')}
                  <form onSubmit={handleSaveExperience} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className={labelClass}>Company *</label>
                      <input
                        className={inputClass('expCompany')}
                        value={expCompany}
                        onChange={(e) => setExpCompany(e.target.value)}
                      />
                      {renderFieldError('expCompany')}
                    </div>
                    <div>
                      <label className={labelClass}>Position *</label>
                      <input
                        className={inputClass('expPosition')}
                        value={expPosition}
                        onChange={(e) => setExpPosition(e.target.value)}
                      />
                      {renderFieldError('expPosition')}
                    </div>
                    <div>
                      <label className={labelClass}>Employment Type</label>
                      <select
                        className={inputClass()}
                        value={expType}
                        onChange={(e) => setExpType(e.target.value as EmploymentType)}
                      >
                        <option value="FULL_TIME">Full Time</option>
                        <option value="PART_TIME">Part Time</option>
                        <option value="CONTRACT">Contract</option>
                        <option value="INTERNSHIP">Internship</option>
                        <option value="FREELANCE">Freelance</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Location</label>
                      <input
                        className={inputClass()}
                        value={expLocation}
                        onChange={(e) => setExpLocation(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Start Date *</label>
                      <input
                        type="date"
                        className={inputClass('expStartDate')}
                        value={expStartDate}
                        onChange={(e) => setExpStartDate(e.target.value)}
                      />
                      {renderFieldError('expStartDate')}
                    </div>
                    <div>
                      <label className={labelClass}>End Date {!expCurrent && '*'}</label>
                      <input
                        type="date"
                        className={inputClass('expEndDate')}
                        disabled={expCurrent}
                        value={expEndDate}
                        onChange={(e) => setExpEndDate(e.target.value)}
                      />
                      {renderFieldError('expEndDate')}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-3">
                      <input
                        type="checkbox"
                        checked={expCurrent}
                        onChange={(e) => setExpCurrent(e.target.checked)}
                      />
                      Currently working here
                    </label>
                    <div className="md:col-span-3">
                      <label className={labelClass}>Description</label>
                      <textarea
                        className={inputClass()}
                        rows={2}
                        value={expDescription}
                        onChange={(e) => setExpDescription(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-3 flex items-center gap-2">
                      <button type="submit" disabled={busy} className={btnPrimary}>
                        {editingExpId ? 'Save Changes' : 'Add Experience'}
                      </button>
                      {editingExpId && (
                        <button
                          type="button"
                          onClick={resetExpForm}
                          className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="space-y-2">
                    {profile.experiences.map((exp) => (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between rounded-lg bg-[#10141D] border border-slate-800 px-4 py-2.5 text-sm"
                      >
                        <div>
                          <div className="font-medium text-white">
                            {exp.jobTitle} · {exp.company}
                          </div>
                          <div className="text-xs text-slate-400">
                            {exp.startDate.slice(0, 10)} —{' '}
                            {exp.isCurrent ? 'Present' : exp.endDate?.slice(0, 10) ?? ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingExpId(exp.id);
                              setExpCompany(exp.company);
                              setExpPosition(exp.jobTitle);
                              setExpType(exp.employmentType ?? 'FULL_TIME');
                              setExpLocation(exp.location ?? '');
                              setExpStartDate(exp.startDate.slice(0, 10));
                              setExpEndDate(exp.endDate ? exp.endDate.slice(0, 10) : '');
                              setExpCurrent(exp.isCurrent);
                              setExpDescription(exp.description ?? '');
                            }}
                            className="p-1.5 text-slate-400 hover:text-[#10B981]"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runSectionAction('experience', () =>
                                candidateProfileApi.deleteExperience(exp.id),
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Education */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <GraduationCap className="w-4 h-4 text-[#10B981]" />
                    <h2>Education</h2>
                  </div>
                  {renderSectionError('education')}
                  <form onSubmit={handleSaveEducation} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className={labelClass}>Institution *</label>
                      <input
                        className={inputClass('eduInstitution')}
                        value={eduInstitution}
                        onChange={(e) => {
                          setEduInstitution(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, eduInstitution: '' }));
                        }}
                      />
                      {renderFieldError('eduInstitution')}
                    </div>
                    <div>
                      <label className={labelClass}>Degree *</label>
                      <input
                        className={inputClass('eduDegree')}
                        value={eduDegree}
                        onChange={(e) => {
                          setEduDegree(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, eduDegree: '' }));
                        }}
                      />
                      {renderFieldError('eduDegree')}
                    </div>
                    <div>
                      <label className={labelClass}>Field of Study</label>
                      <input
                        className={inputClass()}
                        value={eduField}
                        onChange={(e) => setEduField(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Start Date *</label>
                      <input
                        type="date"
                        className={inputClass('eduStartDate')}
                        value={eduStartDate}
                        onChange={(e) => {
                          setEduStartDate(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, eduStartDate: '' }));
                        }}
                      />
                      {renderFieldError('eduStartDate')}
                    </div>
                    <div>
                      <label className={labelClass}>End Date {!eduCurrent && '*'}</label>
                      <input
                        type="date"
                        className={inputClass('eduEndDate')}
                        disabled={eduCurrent}
                        value={eduEndDate}
                        onChange={(e) => {
                          setEduEndDate(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, eduEndDate: '' }));
                        }}
                      />
                      {renderFieldError('eduEndDate')}
                    </div>
                    <div>
                      <label className={labelClass}>Grade / CGPA *</label>
                      <input
                        className={inputClass('eduGrade')}
                        value={eduGrade}
                        onChange={(e) => {
                          setEduGrade(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, eduGrade: '' }));
                        }}
                      />
                      {renderFieldError('eduGrade')}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-slate-300 md:col-span-3">
                      <input
                        type="checkbox"
                        checked={eduCurrent}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setEduCurrent(checked);
                          if (checked) {
                            setEduEndDate('');
                            setFieldErrors((prev) => ({ ...prev, eduEndDate: '' }));
                          }
                        }}
                      />
                      Currently studying
                    </label>
                    <div className="md:col-span-3 flex items-center gap-2">
                      <button type="submit" disabled={busy} className={btnPrimary}>
                        {editingEduId ? 'Save Changes' : 'Add Education'}
                      </button>
                      {editingEduId && (
                        <button
                          type="button"
                          onClick={resetEduForm}
                          className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="space-y-2">
                    {profile.education.map((edu) => (
                      <div
                        key={edu.id}
                        className="flex items-center justify-between rounded-lg bg-[#10141D] border border-slate-800 px-4 py-2.5 text-sm"
                      >
                        <div>
                          <div className="font-medium text-white">
                            {edu.degree} · {edu.institution}
                          </div>
                          {edu.fieldOfStudy && (
                            <div className="text-xs text-slate-400">{edu.fieldOfStudy}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEduId(edu.id);
                              setEduInstitution(edu.institution);
                              setEduDegree(edu.degree);
                              setEduField(edu.fieldOfStudy ?? '');
                              setEduStartDate(edu.startDate ? edu.startDate.slice(0, 10) : '');
                              setEduEndDate(edu.endDate ? edu.endDate.slice(0, 10) : '');
                              setEduCurrent(!edu.endDate);
                              setEduGrade(edu.grade ?? '');
                            }}
                            className="p-1.5 text-slate-400 hover:text-[#10B981]"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runSectionAction('education', () =>
                                candidateProfileApi.deleteEducation(edu.id),
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Projects */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <FolderGit2 className="w-4 h-4 text-[#10B981]" />
                    <h2>Projects</h2>
                  </div>
                  {renderSectionError('projects')}
                  <form onSubmit={handleSaveProject} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Project Title *</label>
                      <input
                        className={inputClass('projTitle')}
                        value={projTitle}
                        onChange={(e) => setProjTitle(e.target.value)}
                      />
                      {renderFieldError('projTitle')}
                    </div>
                    <div>
                      <label className={labelClass}>Technologies (comma-separated)</label>
                      <input
                        className={inputClass()}
                        value={projTechs}
                        onChange={(e) => setProjTechs(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Project URL</label>
                      <input
                        className={inputClass()}
                        value={projUrl}
                        onChange={(e) => setProjUrl(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Repository URL *</label>
                      <input
                        className={inputClass('projRepoUrl')}
                        value={projRepoUrl}
                        onChange={(e) => setProjRepoUrl(e.target.value)}
                      />
                      {renderFieldError('projRepoUrl')}
                    </div>
                    <div>
                      <label className={labelClass}>Start Date</label>
                      <input
                        type="date"
                        className={inputClass()}
                        value={projStartDate}
                        onChange={(e) => setProjStartDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>End Date</label>
                      <input
                        type="date"
                        className={inputClass('projEndDate')}
                        value={projEndDate}
                        onChange={(e) => setProjEndDate(e.target.value)}
                      />
                      {renderFieldError('projEndDate')}
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelClass}>Description</label>
                      <textarea
                        className={inputClass()}
                        rows={2}
                        value={projDescription}
                        onChange={(e) => setProjDescription(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center gap-2">
                      <button type="submit" disabled={busy} className={btnPrimary}>
                        {editingProjId ? 'Save Changes' : 'Add Project'}
                      </button>
                      {editingProjId && (
                        <button
                          type="button"
                          onClick={resetProjForm}
                          className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="space-y-2">
                    {profile.projects.map((p) => {
                      const safeProjectUrl = normalizeExternalUrl(p.projectUrl);
                      const safeRepoUrl = normalizeExternalUrl(p.repositoryUrl);
                      return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-lg bg-[#10141D] border border-slate-800 px-4 py-2.5 text-sm"
                      >
                        <div>
                          <div className="font-medium text-white">{p.title}</div>
                          {(safeProjectUrl || safeRepoUrl) && (
                            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                              {safeProjectUrl && (
                                <a
                                  href={safeProjectUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#10B981] hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Project URL
                                </a>
                              )}
                              {safeRepoUrl && (
                                <a
                                  href={safeRepoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-slate-300 hover:text-[#10B981] hover:underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Repository
                                </a>
                              )}
                            </div>
                          )}
                          {p.technologies.length > 0 && (
                            <div className="text-xs text-slate-400 mt-1">{p.technologies.join(', ')}</div>
                          )}
                          {p.createdAt && (
                            <div className="text-[11px] text-slate-500 mt-1">
                              Saved {new Date(p.createdAt).toLocaleString()}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProjId(p.id);
                              setProjTitle(p.title);
                              setProjDescription(p.description ?? '');
                              setProjUrl(p.projectUrl ?? '');
                              setProjRepoUrl(p.repositoryUrl ?? '');
                              setProjTechs(p.technologies.join(', '));
                              setProjStartDate(p.startDate ? p.startDate.slice(0, 10) : '');
                              setProjEndDate(p.endDate ? p.endDate.slice(0, 10) : '');
                            }}
                            className="p-1.5 text-slate-400 hover:text-[#10B981]"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runSectionAction('projects', () =>
                                candidateProfileApi.deleteProject(p.id),
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </section>

                {/* Certifications */}
                <section className={cardClass}>
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <Award className="w-4 h-4 text-[#10B981]" />
                    <h2>Certifications</h2>
                  </div>
                  {renderSectionError('certifications')}
                  <form onSubmit={handleSaveCertification} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Certification Name *</label>
                      <input
                        className={inputClass('certName')}
                        value={certName}
                        onChange={(e) => setCertName(e.target.value)}
                      />
                      {renderFieldError('certName')}
                    </div>
                    <div>
                      <label className={labelClass}>Issuing Organization *</label>
                      <input
                        className={inputClass('certOrg')}
                        value={certOrg}
                        onChange={(e) => setCertOrg(e.target.value)}
                      />
                      {renderFieldError('certOrg')}
                    </div>
                    <div>
                      <label className={labelClass}>Issue Date</label>
                      <input
                        type="date"
                        className={inputClass()}
                        value={certIssueDate}
                        onChange={(e) => setCertIssueDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Expiry Date</label>
                      <input
                        type="date"
                        className={inputClass('certExpiryDate')}
                        value={certExpiryDate}
                        onChange={(e) => setCertExpiryDate(e.target.value)}
                      />
                      {renderFieldError('certExpiryDate')}
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelClass}>Credential URL</label>
                      <input
                        className={inputClass()}
                        value={certUrl}
                        onChange={(e) => setCertUrl(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center gap-2">
                      <button type="submit" disabled={busy} className={btnPrimary}>
                        {editingCertId ? 'Save Changes' : 'Add Certification'}
                      </button>
                      {editingCertId && (
                        <button
                          type="button"
                          onClick={resetCertForm}
                          className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-white"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="space-y-2">
                    {profile.certifications.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-lg bg-[#10141D] border border-slate-800 px-4 py-2.5 text-sm"
                      >
                        <div>
                          <div className="font-medium text-white">
                            {c.name} · {c.issuingOrganization}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCertId(c.id);
                              setCertName(c.name);
                              setCertOrg(c.issuingOrganization);
                              setCertIssueDate(c.issueDate ? c.issueDate.slice(0, 10) : '');
                              setCertExpiryDate(c.expiryDate ? c.expiryDate.slice(0, 10) : '');
                              setCertUrl(c.credentialUrl ?? '');
                            }}
                            className="p-1.5 text-slate-400 hover:text-[#10B981]"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runSectionAction('certifications', () =>
                                candidateProfileApi.deleteCertification(c.id),
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* Save All Changes Footer */}
            <div className="sticky bottom-4 rounded-xl bg-[#171D27]/95 backdrop-blur border border-slate-800 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
              <div className="text-sm">
                {saveAllStatus?.type === 'success' && (
                  <span className="text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {saveAllStatus.message}
                  </span>
                )}
                {saveAllStatus?.type === 'error' && (
                  <span className="text-red-300">{saveAllStatus.message}</span>
                )}
              </div>
              <button
                type="button"
                disabled={savingAll || busy}
                onClick={() => void handleSaveAllChanges()}
                className={btnPrimary}
              >
                {savingAll ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save All Changes
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </CandidateLayout>
  );
};
