export type ProfileVisibility = 'PUBLIC' | 'PRIVATE';
export type ProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type WorkMode = 'ONSITE' | 'REMOTE' | 'HYBRID' | 'ANY';
export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'CONTRACT'
  | 'INTERNSHIP'
  | 'FREELANCE';

export interface CandidateSkill {
  id: string;
  profileId: string;
  name: string;
  proficiency?: ProficiencyLevel | null;
  yearsOfExperience?: number | null;
  createdAt: string;
}

export interface Education {
  id: string;
  profileId: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  grade?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Experience {
  id: string;
  profileId: string;
  company: string;
  jobTitle: string;
  employmentType?: EmploymentType | null;
  location?: string | null;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  profileId: string;
  title: string;
  description?: string | null;
  projectUrl?: string | null;
  repositoryUrl?: string | null;
  technologies: string[];
  startDate?: string | null;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Certification {
  id: string;
  profileId: string;
  name: string;
  issuingOrganization: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateResume {
  id: string;
  profileId: string;
  fileName: string;
  storageKey: string;
  storageVersionId?: string | null;
  mimeType: string;
  fileSize: number;
  isDefault: boolean;
  uploadedAt: string;
}

export interface CandidatePreference {
  id: string;
  profileId: string;
  desiredJobTitle?: string | null;
  preferredLocation?: string | null;
  workMode: WorkMode;
  expectedSalaryMin?: string | number | null;
  expectedSalaryMax?: string | number | null;
  noticePeriodDays?: number | null;
  availableToWork: boolean;
  updatedAt: string;
}

export interface CandidateProfile {
  id: string;
  identityUserId: string;
  headline?: string | null;
  professionalSummary?: string | null;
  phone?: string | null;
  location?: string | null;
  profileImageUrl?: string | null;
  visibility: ProfileVisibility;
  createdAt: string;
  updatedAt: string;
  skills: CandidateSkill[];
  education: Education[];
  experiences: Experience[];
  projects: Project[];
  certifications: Certification[];
  resumes: CandidateResume[];
  preferences?: CandidatePreference | null;
}

export interface ProfileCompletionSection {
  completed: boolean;
  weight: number;
  earned: number;
  missingFields?: string[];
}

export interface ProfileCompletion {
  completionPercentage: number;
  isComplete: boolean;
  sections: {
    basicProfile: ProfileCompletionSection;
    skills: ProfileCompletionSection;
    education: ProfileCompletionSection;
    experience: ProfileCompletionSection;
    resume: ProfileCompletionSection;
    preferences: ProfileCompletionSection;
    projectsOrCertifications: ProfileCompletionSection;
  };
  missingSections: string[];
}

export interface InitiateResumeUploadResponse {
  sessionId: string;
  uploadUrl: string;
  fields: Record<string, string>;
  expiresAt: string;
  constraints: {
    mimeType: string;
    maxFileSizeBytes: number;
  };
}
