import type {
  CreateJobPayload,
  JobBenefit,
  JobHiringStage,
  JobQualification,
  JobRecord,
  JobResponsibility,
  JobScreeningQuestion,
  JobSkill,
} from '../types/job.types';

/**
 * Strips database-managed fields (id, jobId, questionId, createdAt, updatedAt)
 * from a GET /jobs/:jobId response so the form state only holds editable fields.
 */
export function mapJobToFormState(job: JobRecord) {
  return {
    title: job.title || '',
    categoryId: job.categoryId || '',
    summary: job.summary || '',
    description: job.description || '',
    department: job.department || '',
    employmentType: job.employmentType,
    workMode: job.workMode,
    experienceLevel: job.experienceLevel,
    minExperience: job.minExperience != null ? String(job.minExperience) : '',
    maxExperience: job.maxExperience != null ? String(job.maxExperience) : '',
    numberOfOpenings: String(job.numberOfOpenings || 1),
    cities: (job.locations || []).map((l) => l.city),
    minSalary: job.minSalary != null ? String(job.minSalary) : '',
    maxSalary: job.maxSalary != null ? String(job.maxSalary) : '',
    currency: job.currency || 'INR',
    salaryPeriod: job.salaryPeriod || 'YEARLY',
    isSalaryVisible: job.isSalaryVisible ?? true,
    skills: (job.skills || []).map(
      (s): JobSkill => ({
        name: s.name,
        requirementType: s.requirementType,
        ...(s.proficiency ? { proficiency: s.proficiency } : {}),
      }),
    ),
    roleOverview: job.roleOverview || '',
    expectedOutcomes: job.expectedOutcomes || '',
    responsibilities: (job.responsibilities || []).map(
      (r, idx): JobResponsibility => ({
        description: r.description,
        sortOrder: r.sortOrder ?? idx,
      }),
    ),
    qualifications: (job.qualifications || []).map(
      (q, idx): JobQualification => ({
        type: q.type,
        title: q.title,
        ...(q.description ? { description: q.description } : {}),
        sortOrder: q.sortOrder ?? idx,
      }),
    ),
    benefits: (job.benefits || []).map(
      (b, idx): JobBenefit => ({
        name: b.name,
        sortOrder: b.sortOrder ?? idx,
      }),
    ),
    hiringStages: (job.hiringStages || []).map(
      (s, idx): JobHiringStage => ({
        name: s.name,
        ...(s.description ? { description: s.description } : {}),
        sortOrder: s.sortOrder ?? idx,
      }),
    ),
    screeningQuestions: (job.screeningQuestions || []).map(
      (q, idx): JobScreeningQuestion => ({
        question: q.question,
        ...(q.description ? { description: q.description } : {}),
        type: q.type,
        isRequired: q.isRequired ?? true,
        sortOrder: q.sortOrder ?? idx,
        ...(q.options && q.options.length > 0
          ? {
              options: q.options.map((opt, optIdx) => ({
                label: opt.label,
                value: opt.value,
                sortOrder: opt.sortOrder ?? optIdx,
              })),
            }
          : {}),
      }),
    ),
  };
}

/**
 * Converts form state into the exact CreateJobDto / UpdateJobDto payload,
 * ensuring no server-managed fields (id, jobId, createdAt, updatedAt) are sent.
 */
export function buildJobPayload(input: {
  categoryId: string;
  title: string;
  summary: string;
  description: string;
  department: string;
  employmentType: CreateJobPayload['employmentType'];
  workMode: CreateJobPayload['workMode'];
  experienceLevel: CreateJobPayload['experienceLevel'];
  minExperience: string;
  maxExperience: string;
  numberOfOpenings: string;
  minSalary: string;
  maxSalary: string;
  currency: string;
  salaryPeriod: CreateJobPayload['salaryPeriod'];
  isSalaryVisible: boolean;
  roleOverview: string;
  expectedOutcomes: string;
  cities: string[];
  skills: JobSkill[];
  responsibilities: JobResponsibility[];
  qualifications: JobQualification[];
  benefits: JobBenefit[];
  hiringStages: JobHiringStage[];
  screeningQuestions: JobScreeningQuestion[];
}): CreateJobPayload {
  return {
    categoryId: input.categoryId.trim(),
    title: input.title.trim(),
    summary: input.summary.trim(),
    description: input.description.trim(),
    ...(input.department.trim() ? { department: input.department.trim() } : {}),
    employmentType: input.employmentType,
    workMode: input.workMode,
    experienceLevel: input.experienceLevel,
    ...(input.minExperience !== ''
      ? { minExperience: Number(input.minExperience) }
      : {}),
    ...(input.maxExperience !== ''
      ? { maxExperience: Number(input.maxExperience) }
      : {}),
    numberOfOpenings: Number(input.numberOfOpenings),
    ...(input.minSalary !== '' ? { minSalary: Number(input.minSalary) } : {}),
    ...(input.maxSalary !== '' ? { maxSalary: Number(input.maxSalary) } : {}),
    currency: input.currency.trim() || 'INR',
    salaryPeriod: input.salaryPeriod,
    isSalaryVisible: input.isSalaryVisible,
    ...(input.roleOverview.trim()
      ? { roleOverview: input.roleOverview.trim() }
      : {}),
    ...(input.expectedOutcomes.trim()
      ? { expectedOutcomes: input.expectedOutcomes.trim() }
      : {}),
    locations: input.cities.map((city) => ({ city: city.trim() })),
    skills: input.skills.map((s) => ({
      name: s.name.trim(),
      requirementType: s.requirementType,
      ...(s.proficiency ? { proficiency: s.proficiency } : {}),
    })),
    responsibilities: input.responsibilities.map((r, idx) => ({
      description: r.description.trim(),
      sortOrder: r.sortOrder ?? idx,
    })),
    qualifications: input.qualifications.map((q, idx) => ({
      type: q.type,
      title: q.title.trim(),
      ...(q.description?.trim() ? { description: q.description.trim() } : {}),
      sortOrder: q.sortOrder ?? idx,
    })),
    benefits: input.benefits.map((b, idx) => ({
      name: b.name.trim(),
      sortOrder: b.sortOrder ?? idx,
    })),
    hiringStages: input.hiringStages.map((s, idx) => ({
      name: s.name.trim(),
      ...(s.description?.trim() ? { description: s.description.trim() } : {}),
      sortOrder: s.sortOrder ?? idx,
    })),
    screeningQuestions: input.screeningQuestions.map((q, idx) => ({
      question: q.question.trim(),
      ...(q.description?.trim() ? { description: q.description.trim() } : {}),
      type: q.type,
      isRequired: q.isRequired ?? true,
      sortOrder: q.sortOrder ?? idx,
      ...(q.options && q.options.length > 0
        ? {
            options: q.options.map((opt, optIdx) => ({
              label: opt.label.trim(),
              value: opt.value.trim(),
              sortOrder: opt.sortOrder ?? optIdx,
            })),
          }
        : {}),
    })),
  };
}
