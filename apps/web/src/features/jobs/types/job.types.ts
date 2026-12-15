export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'CLOSED' | 'ARCHIVED';

export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'CONTRACT'
  | 'INTERNSHIP'
  | 'FREELANCE';

export type WorkMode = 'ONSITE' | 'REMOTE' | 'HYBRID';

export type ExperienceLevel =
  | 'ENTRY'
  | 'MID'
  | 'SENIOR'
  | 'LEAD'
  | 'EXECUTIVE';

export type SalaryPeriod = 'HOURLY' | 'MONTHLY' | 'YEARLY';

export type SkillRequirementType = 'REQUIRED' | 'PREFERRED';

export type SkillProficiency = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';

export type QualificationType = 'MINIMUM' | 'PREFERRED';

export type ScreeningQuestionType =
  | 'TEXT'
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'YES_NO'
  | 'NUMBER';

export interface JobCategory {
  id: string;
  name: string;
  slug?: string;
}

export interface JobLocation {
  id?: string;
  city: string;
}

export interface JobSkill {
  id?: string;
  name: string;
  requirementType: SkillRequirementType;
  proficiency?: SkillProficiency;
}

export interface JobResponsibility {
  id?: string;
  description: string;
  sortOrder?: number;
}

export interface JobQualification {
  id?: string;
  type: QualificationType;
  title: string;
  description?: string;
  sortOrder?: number;
}

export interface JobBenefit {
  id?: string;
  name: string;
  sortOrder?: number;
}

export interface JobHiringStage {
  id?: string;
  name: string;
  description?: string;
  sortOrder?: number;
}

export interface JobScreeningQuestionOption {
  id?: string;
  label: string;
  value: string;
  sortOrder?: number;
}

export interface JobScreeningQuestion {
  id?: string;
  question: string;
  description?: string;
  type: ScreeningQuestionType;
  isRequired?: boolean;
  sortOrder?: number;
  options?: JobScreeningQuestionOption[];
}

export interface JobRecord {
  id: string;
  organizationId?: string;
  categoryId: string;
  category?: JobCategory | null;
  title: string;
  summary: string;
  description: string;
  department?: string | null;
  employmentType: EmploymentType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  minExperience?: number | null;
  maxExperience?: number | null;
  numberOfOpenings: number;
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string | null;
  salaryPeriod?: SalaryPeriod | null;
  isSalaryVisible?: boolean;
  roleOverview?: string | null;
  expectedOutcomes?: string | null;
  applicationDeadline?: string | null;
  maxApplications?: number | null;
  allowApplications?: boolean;
  status: JobStatus;
  locations: JobLocation[];
  skills?: JobSkill[];
  responsibilities?: JobResponsibility[];
  qualifications?: JobQualification[];
  benefits?: JobBenefit[];
  hiringStages?: JobHiringStage[];
  screeningQuestions?: JobScreeningQuestion[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobPayload {
  categoryId: string;
  title: string;
  summary: string;
  description: string;
  department?: string;
  employmentType: EmploymentType;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel;
  minExperience?: number;
  maxExperience?: number;
  numberOfOpenings: number;
  minSalary?: number;
  maxSalary?: number;
  currency?: string;
  salaryPeriod?: SalaryPeriod;
  isSalaryVisible?: boolean;
  roleOverview?: string;
  expectedOutcomes?: string;
  applicationDeadline?: string;
  maxApplications?: number;
  allowApplications?: boolean;
  locations: JobLocation[];
  skills?: JobSkill[];
  responsibilities?: JobResponsibility[];
  qualifications?: JobQualification[];
  benefits?: JobBenefit[];
  hiringStages?: JobHiringStage[];
  screeningQuestions?: JobScreeningQuestion[];
}

export interface ListJobsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: JobStatus | '';
  categoryId?: string;
  employmentType?: EmploymentType | '';
  sortBy?: 'newest' | 'oldest';
}

export interface ListJobsResponse {
  data: JobRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
