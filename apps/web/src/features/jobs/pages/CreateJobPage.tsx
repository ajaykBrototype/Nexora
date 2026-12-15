import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { JobsLayout } from '../components/JobsLayout';
import { FieldError } from '../components/FieldError';
import { jobsApi } from '../services/jobsApi';
import { buildJobPayload, mapJobToFormState } from '../utils/jobFormMapper';
import {
  mapBackendValidationErrors,
  validateJobForm,
  type JobFieldErrors,
} from '../utils/jobValidation';
import type {
  EmploymentType,
  ExperienceLevel,
  JobBenefit,
  JobCategory,
  JobHiringStage,
  JobQualification,
  JobResponsibility,
  JobScreeningQuestion,
  JobSkill,
  QualificationType,
  SalaryPeriod,
  ScreeningQuestionType,
  SkillProficiency,
  SkillRequirementType,
  WorkMode,
} from '../types/job.types';

export const CreateJobPage: React.FC = () => {
  const navigate = useNavigate();
  const { jobId } = useParams<{ jobId?: string }>();
  const isEditMode = Boolean(jobId);

  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [isLoadingJob, setIsLoadingJob] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<JobFieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const validationBanner =
    hasSubmitted && Object.keys(fieldErrors).length > 0
      ? 'Please fix the highlighted fields below before saving.'
      : null;

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateField = (field: string) => {
    const errors = validateJobForm({
      title,
      categoryId,
      summary,
      description,
      numberOfOpenings,
      cities,
      minExperience,
      maxExperience,
      minSalary,
      maxSalary,
    });
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (errors[field]) {
        next[field] = errors[field];
      } else {
        delete next[field];
      }
      return next;
    });
  };

  // Section 1: Basic Information
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('FULL_TIME');
  const [workMode, setWorkMode] = useState<WorkMode>('HYBRID');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('MID_LEVEL' as ExperienceLevel);
  const [minExperience, setMinExperience] = useState<string>('2');
  const [maxExperience, setMaxExperience] = useState<string>('5');
  const [numberOfOpenings, setNumberOfOpenings] = useState<string>('1');
  const [cityInput, setCityInput] = useState('');
  const [cities, setCities] = useState<string[]>([]);

  // Section 2: Compensation
  const [minSalary, setMinSalary] = useState<string>('');
  const [maxSalary, setMaxSalary] = useState<string>('');
  const [currency, setCurrency] = useState('INR');
  const [salaryPeriod, setSalaryPeriod] = useState<SalaryPeriod>('YEARLY');
  const [isSalaryVisible, setIsSalaryVisible] = useState(true);

  // Section 3: Skills
  const [skills, setSkills] = useState<JobSkill[]>([]);
  const [skillName, setSkillName] = useState('');
  const [skillReqType, setSkillReqType] = useState<SkillRequirementType>('REQUIRED');
  const [skillProficiency, setSkillProficiency] =
    useState<SkillProficiency>('INTERMEDIATE');

  // Section 4: Role Overview & Responsibilities
  const [roleOverview, setRoleOverview] = useState('');
  const [expectedOutcomes, setExpectedOutcomes] = useState('');
  const [responsibilities, setResponsibilities] = useState<JobResponsibility[]>([]);
  const [respInput, setRespInput] = useState('');

  // Section 5: Qualifications & Benefits
  const [qualifications, setQualifications] = useState<JobQualification[]>([]);
  const [qualType, setQualType] = useState<QualificationType>('MINIMUM');
  const [qualTitle, setQualTitle] = useState('');
  const [qualDesc, setQualDesc] = useState('');
  const [benefits, setBenefits] = useState<JobBenefit[]>([]);
  const [benefitInput, setBenefitInput] = useState('');

  // Section 6: Hiring Stages
  const [hiringStages, setHiringStages] = useState<JobHiringStage[]>([
    { name: 'Resume Screening', description: 'Initial profile review', sortOrder: 0 },
    { name: 'Technical Interview', description: 'Core engineering evaluation', sortOrder: 1 },
  ]);
  const [stageName, setStageName] = useState('');
  const [stageDesc, setStageDesc] = useState('');

  // Section 7: Screening Questions
  const [screeningQuestions, setScreeningQuestions] = useState<JobScreeningQuestion[]>([]);
  const [qText, setQText] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qType, setQType] = useState<ScreeningQuestionType>('TEXT');
  const [qRequired, setQRequired] = useState(true);
  const [qOptionInput, setQOptionInput] = useState('');
  const [qOptions, setQOptions] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    jobsApi
      .listCategories()
      .then((cats) => {
        if (!cancelled) {
          setCategories(cats);
          if (cats.length > 0 && !categoryId) {
            setCategoryId(cats[0].id);
          }
        }
      })
      .catch(() => {
        // Categories can be entered manually if endpoint is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    setIsLoadingJob(true);
    jobsApi
      .getJobById(jobId)
      .then((job) => {
        if (cancelled) return;
        const mapped = mapJobToFormState(job);
        setTitle(mapped.title);
        setCategoryId(mapped.categoryId);
        setSummary(mapped.summary);
        setDescription(mapped.description);
        setDepartment(mapped.department);
        setEmploymentType(mapped.employmentType);
        setWorkMode(mapped.workMode);
        setExperienceLevel(mapped.experienceLevel);
        setMinExperience(mapped.minExperience);
        setMaxExperience(mapped.maxExperience);
        setNumberOfOpenings(mapped.numberOfOpenings);
        setCities(mapped.cities);
        setMinSalary(mapped.minSalary);
        setMaxSalary(mapped.maxSalary);
        setCurrency(mapped.currency);
        setSalaryPeriod(mapped.salaryPeriod);
        setIsSalaryVisible(mapped.isSalaryVisible);
        setSkills(mapped.skills);
        setRoleOverview(mapped.roleOverview);
        setExpectedOutcomes(mapped.expectedOutcomes);
        setResponsibilities(mapped.responsibilities);
        setQualifications(mapped.qualifications);
        setBenefits(mapped.benefits);
        setHiringStages(mapped.hiringStages);
        setScreeningQuestions(mapped.screeningQuestions);
      })
      .catch(() => {
        if (!cancelled) setApiError('Failed to load existing job details.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingJob(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  const addCity = () => {
    const trimmed = cityInput.trim();
    if (trimmed.length >= 2 && !cities.includes(trimmed)) {
      setCities([...cities, trimmed]);
      setCityInput('');
    }
  };

  const addSkill = () => {
    const trimmed = skillName.trim();
    if (trimmed.length < 2) return;
    setSkills([
      ...skills,
      { name: trimmed, requirementType: skillReqType, proficiency: skillProficiency },
    ]);
    setSkillName('');
  };

  const addResponsibility = () => {
    const trimmed = respInput.trim();
    if (trimmed.length < 5) return;
    setResponsibilities([
      ...responsibilities,
      { description: trimmed, sortOrder: responsibilities.length },
    ]);
    setRespInput('');
  };

  const addQualification = () => {
    const trimmedTitle = qualTitle.trim();
    if (trimmedTitle.length < 2) return;
    setQualifications([
      ...qualifications,
      {
        type: qualType,
        title: trimmedTitle,
        description: qualDesc.trim() || undefined,
        sortOrder: qualifications.length,
      },
    ]);
    setQualTitle('');
    setQualDesc('');
  };

  const addBenefit = () => {
    const trimmed = benefitInput.trim();
    if (trimmed.length < 2) return;
    setBenefits([...benefits, { name: trimmed, sortOrder: benefits.length }]);
    setBenefitInput('');
  };

  const addStage = () => {
    const trimmed = stageName.trim();
    if (trimmed.length < 2) return;
    setHiringStages([
      ...hiringStages,
      {
        name: trimmed,
        description: stageDesc.trim() || undefined,
        sortOrder: hiringStages.length,
      },
    ]);
    setStageName('');
    setStageDesc('');
  };

  const moveStage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= hiringStages.length) return;
    const copy = [...hiringStages];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setHiringStages(copy.map((s, idx) => ({ ...s, sortOrder: idx })));
  };

  const addQuestion = () => {
    const trimmed = qText.trim();
    if (trimmed.length < 5) return;
    if ((qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE') && qOptions.length === 0) {
      setApiError('Choice-based screening questions require at least one option.');
      return;
    }
    setApiError(null);
    setScreeningQuestions([
      ...screeningQuestions,
      {
        question: trimmed,
        description: qDesc.trim() || undefined,
        type: qType,
        isRequired: qRequired,
        sortOrder: screeningQuestions.length,
        ...(qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE'
          ? {
              options: qOptions.map((opt, idx) => ({
                label: opt,
                value: opt.toLowerCase().replace(/\s+/g, '_'),
                sortOrder: idx,
              })),
            }
          : {}),
      },
    ]);
    setQText('');
    setQDesc('');
    setQOptions([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setHasSubmitted(true);

    const errors = validateJobForm({
      title,
      categoryId,
      summary,
      description,
      numberOfOpenings,
      cities,
      minExperience,
      maxExperience,
      minSalary,
      maxSalary,
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setApiError(null);
      const firstKey = Object.keys(errors)[0];
      const firstEl = document.getElementById(`job-field-${firstKey}`);
      if (firstEl) {
        firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstEl.focus();
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    setFieldErrors({});
    setApiError(null);
    setIsSubmitting(true);

    const payload = buildJobPayload({
      categoryId,
      title,
      summary,
      description,
      department,
      employmentType,
      workMode,
      experienceLevel,
      minExperience,
      maxExperience,
      numberOfOpenings,
      minSalary,
      maxSalary,
      currency,
      salaryPeriod,
      isSalaryVisible,
      roleOverview,
      expectedOutcomes,
      cities,
      skills,
      responsibilities,
      qualifications,
      benefits,
      hiringStages,
      screeningQuestions,
    });

    try {
      const saved =
        isEditMode && jobId
          ? await jobsApi.updateJob(jobId, payload)
          : await jobsApi.createJob(payload);
      setSuccessMessage(
        isEditMode ? 'Job updated successfully.' : 'Draft job created successfully.',
      );
      setTimeout(() => {
        navigate(`/company/jobs/${saved.id}`, {
          state: { job: saved },
          replace: true,
        });
      }, 600);
    } catch (err: unknown) {
      const mapped = mapBackendValidationErrors(err);
      setFieldErrors(mapped.fieldErrors);
      setApiError(mapped.generalError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getInputClass = (hasError?: boolean) =>
    `w-full px-3.5 py-2.5 bg-[#10141D] border ${
      hasError ? 'border-rose-500' : 'border-slate-800 focus:border-[#10B981]'
    } rounded-xl text-xs text-white placeholder:text-slate-500 outline-none transition-colors`;
  const inputClass = getInputClass(false);
  const labelClass = 'block text-xs font-medium text-slate-300 mb-1.5';

  return (
    <JobsLayout>
      <form onSubmit={handleSubmit} noValidate className="space-y-6 max-w-5xl mx-auto pb-12">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('/company/jobs')}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Jobs Management</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {isEditMode ? 'Edit Job Requisition' : 'Create New Job Requisition'}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {isEditMode
                ? 'Update your job requisition details and save changes.'
                : 'Jobs are saved as DRAFT in the Job Service.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/company/jobs')}
              className="px-4 py-2.5 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isLoadingJob}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0A0D14] font-semibold text-xs disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Saving...'
                  : isEditMode
                    ? 'Save Changes'
                    : 'Save as Draft'}
              </span>
            </button>
          </div>
        </div>

        {(apiError || validationBanner) && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{apiError ?? validationBanner}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-xs flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Section 1: Basic Information */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            1. Basic Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Job Title *</label>
              <input
                id="job-field-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearFieldError('title');
                }}
                onBlur={() => validateField('title')}
                placeholder="e.g. Senior Backend Engineer"
                className={getInputClass(Boolean(fieldErrors.title))}
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={fieldErrors.title ? 'job-error-title' : undefined}
              />
              <div id="job-error-title">
                <FieldError message={fieldErrors.title} />
              </div>
            </div>

            <div>
              <label className={labelClass}>Job Category *</label>
              {categories.length > 0 ? (
                <select
                  id="job-field-categoryId"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    clearFieldError('categoryId');
                  }}
                  onBlur={() => validateField('categoryId')}
                  className={getInputClass(Boolean(fieldErrors.categoryId))}
                  aria-invalid={Boolean(fieldErrors.categoryId)}
                  aria-describedby={fieldErrors.categoryId ? 'job-error-categoryId' : undefined}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="job-field-categoryId"
                  type="text"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    clearFieldError('categoryId');
                  }}
                  onBlur={() => validateField('categoryId')}
                  placeholder="Category UUID"
                  className={getInputClass(Boolean(fieldErrors.categoryId))}
                  aria-invalid={Boolean(fieldErrors.categoryId)}
                  aria-describedby={fieldErrors.categoryId ? 'job-error-categoryId' : undefined}
                />
              )}
              <div id="job-error-categoryId">
                <FieldError message={fieldErrors.categoryId} />
              </div>
            </div>

            <div>
              <label className={labelClass}>Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Platform Engineering"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Number of Openings *</label>
              <input
                id="job-field-numberOfOpenings"
                type="number"
                min={1}
                value={numberOfOpenings}
                onChange={(e) => {
                  setNumberOfOpenings(e.target.value);
                  clearFieldError('numberOfOpenings');
                }}
                onBlur={() => validateField('numberOfOpenings')}
                className={getInputClass(Boolean(fieldErrors.numberOfOpenings))}
                aria-invalid={Boolean(fieldErrors.numberOfOpenings)}
                aria-describedby={
                  fieldErrors.numberOfOpenings ? 'job-error-numberOfOpenings' : undefined
                }
              />
              <div id="job-error-numberOfOpenings">
                <FieldError message={fieldErrors.numberOfOpenings} />
              </div>
            </div>

            <div>
              <label className={labelClass}>Employment Type *</label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className={inputClass}
              >
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="FREELANCE">Freelance</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Work Mode *</label>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                className={inputClass}
              >
                <option value="HYBRID">Hybrid</option>
                <option value="REMOTE">Remote</option>
                <option value="ONSITE">Onsite</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Experience Level *</label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className={inputClass}
              >
                <option value="ENTRY_LEVEL">Entry Level</option>
                <option value="JUNIOR">Junior</option>
                <option value="MID_LEVEL">Mid Level</option>
                <option value="SENIOR">Senior</option>
                <option value="LEAD">Lead</option>
                <option value="EXECUTIVE">Executive</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Min Exp (yrs)</label>
                <input
                  id="job-field-minExperience"
                  type="number"
                  min={0}
                  value={minExperience}
                  onChange={(e) => {
                    setMinExperience(e.target.value);
                    clearFieldError('minExperience');
                  }}
                  onBlur={() => validateField('minExperience')}
                  className={getInputClass(Boolean(fieldErrors.minExperience))}
                  aria-invalid={Boolean(fieldErrors.minExperience)}
                  aria-describedby={
                    fieldErrors.minExperience ? 'job-error-minExperience' : undefined
                  }
                />
                <div id="job-error-minExperience">
                  <FieldError message={fieldErrors.minExperience} />
                </div>
              </div>
              <div>
                <label className={labelClass}>Max Exp (yrs)</label>
                <input
                  id="job-field-maxExperience"
                  type="number"
                  min={0}
                  value={maxExperience}
                  onChange={(e) => {
                    setMaxExperience(e.target.value);
                    clearFieldError('maxExperience');
                    clearFieldError('minExperience');
                  }}
                  onBlur={() => {
                    validateField('maxExperience');
                    validateField('minExperience');
                  }}
                  className={getInputClass(Boolean(fieldErrors.maxExperience))}
                  aria-invalid={Boolean(fieldErrors.maxExperience)}
                  aria-describedby={
                    fieldErrors.maxExperience ? 'job-error-maxExperience' : undefined
                  }
                />
                <div id="job-error-maxExperience">
                  <FieldError message={fieldErrors.maxExperience} />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className={labelClass}>Job Summary * (min 10 chars)</label>
            <input
              id="job-field-summary"
              type="text"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                clearFieldError('summary');
              }}
              onBlur={() => validateField('summary')}
              placeholder="Brief 1-2 sentence overview of the role"
              className={getInputClass(Boolean(fieldErrors.summary))}
              aria-invalid={Boolean(fieldErrors.summary)}
              aria-describedby={fieldErrors.summary ? 'job-error-summary' : undefined}
            />
            <div id="job-error-summary">
              <FieldError message={fieldErrors.summary} />
            </div>
          </div>

          <div>
            <label className={labelClass}>Job Description * (min 20 chars)</label>
            <textarea
              id="job-field-description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearFieldError('description');
              }}
              onBlur={() => validateField('description')}
              placeholder="Detailed description of the role, team, and technical stack..."
              className={getInputClass(Boolean(fieldErrors.description))}
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description ? 'job-error-description' : undefined
              }
            />
            <div id="job-error-description">
              <FieldError message={fieldErrors.description} />
            </div>
          </div>

          {/* Locations */}
          <div>
            <label className={labelClass}>Job Locations (Cities) *</label>
            <div className="flex gap-2">
              <input
                id="job-field-cities"
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCity();
                  }
                }}
                placeholder="e.g. Bengaluru"
                className={getInputClass(Boolean(fieldErrors.cities))}
                aria-invalid={Boolean(fieldErrors.cities)}
                aria-describedby={fieldErrors.cities ? 'job-error-cities' : undefined}
              />
              <button
                type="button"
                onClick={addCity}
                className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white shrink-0"
              >
                Add City
              </button>
            </div>
            <div id="job-error-cities">
              <FieldError message={fieldErrors.cities} />
            </div>
            {cities.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2.5">
                {cities.map((city) => (
                  <span
                    key={city}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10B981]/15 text-[#10B981] text-xs font-medium"
                  >
                    {city}
                    <button
                      type="button"
                      onClick={() => setCities(cities.filter((c) => c !== city))}
                      className="hover:text-white"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Compensation */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            2. Compensation
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Minimum Salary</label>
              <input
                type="number"
                min={0}
                value={minSalary}
                onChange={(e) => {
                  setMinSalary(e.target.value);
                  clearFieldError('minSalary');
                }}
                placeholder="e.g. 1800000"
                className={getInputClass(Boolean(fieldErrors.minSalary))}
              />
              <FieldError message={fieldErrors.minSalary} />
            </div>
            <div>
              <label className={labelClass}>Maximum Salary</label>
              <input
                type="number"
                min={0}
                value={maxSalary}
                onChange={(e) => setMaxSalary(e.target.value)}
                placeholder="e.g. 2800000"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Currency</label>
              <input
                type="text"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Salary Period</label>
              <select
                value={salaryPeriod}
                onChange={(e) => setSalaryPeriod(e.target.value as SalaryPeriod)}
                className={inputClass}
              >
                <option value="YEARLY">Yearly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="HOURLY">Hourly</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isSalaryVisible}
              onChange={(e) => setIsSalaryVisible(e.target.checked)}
              className="rounded border-slate-700 bg-[#10141D]"
            />
            <span>Display salary range publicly on job listing</span>
          </label>
        </section>

        {/* Section 3: Skills */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            3. Skills
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Skill name (e.g. TypeScript)"
              className={inputClass}
            />
            <select
              value={skillReqType}
              onChange={(e) => setSkillReqType(e.target.value as SkillRequirementType)}
              className={inputClass}
            >
              <option value="REQUIRED">Required</option>
              <option value="PREFERRED">Preferred</option>
            </select>
            <select
              value={skillProficiency}
              onChange={(e) => setSkillProficiency(e.target.value as SkillProficiency)}
              className={inputClass}
            >
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
              <option value="EXPERT">Expert</option>
            </select>
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Skill</span>
            </button>
          </div>

          {skills.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {skills.map((s, idx) => (
                <span
                  key={`${s.name}-${idx}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#10141D] border border-slate-800 text-xs text-slate-200"
                >
                  <span className="font-semibold text-white">{s.name}</span>
                  <span className="text-[10px] font-mono text-[#10B981]">
                    {s.requirementType}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {s.proficiency}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSkills(skills.filter((_, i) => i !== idx))}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Role Overview & Responsibilities */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            4. Role Overview & Responsibilities
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Role Overview</label>
              <textarea
                rows={3}
                value={roleOverview}
                onChange={(e) => setRoleOverview(e.target.value)}
                placeholder="High-level mission and scope of the role..."
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Expected Outcomes</label>
              <textarea
                rows={3}
                value={expectedOutcomes}
                onChange={(e) => setExpectedOutcomes(e.target.value)}
                placeholder="Key 30/60/90-day or 6-month outcomes..."
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Responsibilities (min 5 chars each)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={respInput}
                onChange={(e) => setRespInput(e.target.value)}
                placeholder="Add a key responsibility..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={addResponsibility}
                className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white shrink-0"
              >
                Add
              </button>
            </div>

            {responsibilities.length > 0 && (
              <ul className="mt-3 space-y-2">
                {responsibilities.map((r, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#10141D] border border-slate-800 text-xs text-slate-200"
                  >
                    <span>{r.description}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setResponsibilities(responsibilities.filter((_, i) => i !== idx))
                      }
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Section 5: Qualifications & Benefits */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-5">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            5. Qualifications & Benefits
          </h2>

          <div className="space-y-3">
            <label className={labelClass}>Qualifications</label>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={qualType}
                onChange={(e) => setQualType(e.target.value as QualificationType)}
                className={inputClass}
              >
                <option value="MINIMUM">Minimum</option>
                <option value="PREFERRED">Preferred</option>
              </select>
              <input
                type="text"
                value={qualTitle}
                onChange={(e) => setQualTitle(e.target.value)}
                placeholder="Qualification title"
                className={inputClass}
              />
              <input
                type="text"
                value={qualDesc}
                onChange={(e) => setQualDesc(e.target.value)}
                placeholder="Description (optional)"
                className={inputClass}
              />
              <button
                type="button"
                onClick={addQualification}
                className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white"
              >
                Add Qualification
              </button>
            </div>

            {qualifications.length > 0 && (
              <div className="space-y-2">
                {qualifications.map((q, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#10141D] border border-slate-800 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] text-[#10B981] mr-2">
                        {q.type}
                      </span>
                      <span className="font-semibold text-white">{q.title}</span>
                      {q.description && (
                        <span className="text-slate-400 ml-2">— {q.description}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQualifications(qualifications.filter((_, i) => i !== idx))
                      }
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className={labelClass}>Benefits</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={benefitInput}
                onChange={(e) => setBenefitInput(e.target.value)}
                placeholder="e.g. Health Insurance, Remote Stipend"
                className={inputClass}
              />
              <button
                type="button"
                onClick={addBenefit}
                className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white shrink-0"
              >
                Add Benefit
              </button>
            </div>
            {benefits.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {benefits.map((b, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10141D] border border-slate-800 text-xs text-slate-200"
                  >
                    {b.name}
                    <button
                      type="button"
                      onClick={() => setBenefits(benefits.filter((_, i) => i !== idx))}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 6: Hiring Stages */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            6. Hiring Stages
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={stageName}
              onChange={(e) => setStageName(e.target.value)}
              placeholder="Stage name (e.g. System Design)"
              className={inputClass}
            />
            <input
              type="text"
              value={stageDesc}
              onChange={(e) => setStageDesc(e.target.value)}
              placeholder="Description (optional)"
              className={inputClass}
            />
            <button
              type="button"
              onClick={addStage}
              className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white"
            >
              Add Stage
            </button>
          </div>

          {hiringStages.length > 0 && (
            <div className="space-y-2">
              {hiringStages.map((stage, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#10141D] border border-slate-800 text-xs"
                >
                  <div>
                    <span className="font-mono text-[#10B981] mr-2">#{idx + 1}</span>
                    <span className="font-semibold text-white">{stage.name}</span>
                    {stage.description && (
                      <span className="text-slate-400 ml-2">— {stage.description}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveStage(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStage(idx, 1)}
                      disabled={idx === hiringStages.length - 1}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHiringStages(
                          hiringStages
                            .filter((_, i) => i !== idx)
                            .map((s, i) => ({ ...s, sortOrder: i })),
                        )
                      }
                      className="p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 7: Screening Questions */}
        <section className="p-6 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
          <h2 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
            7. Screening Questions
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              placeholder="Question (min 5 chars)"
              className={inputClass}
            />
            <input
              type="text"
              value={qDesc}
              onChange={(e) => setQDesc(e.target.value)}
              placeholder="Helper description (optional)"
              className={inputClass}
            />
            <select
              value={qType}
              onChange={(e) => setQType(e.target.value as ScreeningQuestionType)}
              className={inputClass}
            >
              <option value="TEXT">Text</option>
              <option value="SINGLE_CHOICE">Single Choice</option>
              <option value="MULTIPLE_CHOICE">Multiple Choice</option>
              <option value="YES_NO">Yes / No</option>
              <option value="NUMBER">Number</option>
            </select>
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qRequired}
                  onChange={(e) => setQRequired(e.target.checked)}
                />
                <span>Required</span>
              </label>
              <button
                type="button"
                onClick={addQuestion}
                className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 hover:border-[#10B981] text-xs font-semibold text-white"
              >
                Add Question
              </button>
            </div>
          </div>

          {(qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE') && (
            <div className="p-3 rounded-xl bg-[#10141D] border border-slate-800 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qOptionInput}
                  onChange={(e) => setQOptionInput(e.target.value)}
                  placeholder="Add choice option..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = qOptionInput.trim();
                    if (trimmed) {
                      setQOptions([...qOptions, trimmed]);
                      setQOptionInput('');
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-[#1B222D] border border-slate-700 text-xs text-white shrink-0"
                >
                  Add Option
                </button>
              </div>
              {qOptions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {qOptions.map((opt, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1B222D] text-xs text-slate-200"
                    >
                      {opt}
                      <button
                        type="button"
                        onClick={() => setQOptions(qOptions.filter((_, i) => i !== idx))}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {screeningQuestions.length > 0 && (
            <div className="space-y-2">
              {screeningQuestions.map((q, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#10141D] border border-slate-800 text-xs"
                >
                  <div>
                    <span className="font-mono text-[10px] text-[#10B981] mr-2">
                      {q.type}
                    </span>
                    <span className="font-semibold text-white">{q.question}</span>
                    {q.isRequired && (
                      <span className="ml-2 text-[10px] text-amber-400 font-mono">
                        Required
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setScreeningQuestions(
                        screeningQuestions.filter((_, i) => i !== idx),
                      )
                    }
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </form>
    </JobsLayout>
  );
};
