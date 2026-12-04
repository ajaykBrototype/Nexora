import axios from 'axios';

export type JobFieldErrors = Record<string, string>;

export interface ValidationResult {
  fieldErrors: JobFieldErrors;
  generalError: string | null;
}

export function validateJobForm(input: {
  title: string;
  categoryId: string;
  summary: string;
  description: string;
  numberOfOpenings: string;
  cities: string[];
  minExperience: string;
  maxExperience: string;
  minSalary: string;
  maxSalary: string;
}): JobFieldErrors {
  const errors: JobFieldErrors = {};

  if (input.title.trim().length < 3) {
    errors.title = 'Job title must be at least 3 characters.';
  }
  if (!input.categoryId.trim()) {
    errors.categoryId = 'Please select a job category.';
  }
  if (input.summary.trim().length < 10) {
    errors.summary = 'Job summary must be at least 10 characters.';
  }
  if (input.description.trim().length < 20) {
    errors.description = 'Job description must be at least 20 characters.';
  }
  const openings = Number(input.numberOfOpenings);
  if (!Number.isInteger(openings) || openings < 1) {
    errors.numberOfOpenings = 'Number of openings must be at least 1.';
  }
  if (input.cities.length === 0) {
    errors.cities = 'At least one job location (city) is required.';
  }

  const minExp = input.minExperience !== '' ? Number(input.minExperience) : undefined;
  const maxExp = input.maxExperience !== '' ? Number(input.maxExperience) : undefined;
  if (minExp !== undefined && (Number.isNaN(minExp) || minExp < 0)) {
    errors.minExperience = 'Minimum experience must be 0 or greater.';
  }
  if (maxExp !== undefined && (Number.isNaN(maxExp) || maxExp < 0)) {
    errors.maxExperience = 'Maximum experience must be 0 or greater.';
  }
  if (minExp !== undefined && maxExp !== undefined && minExp > maxExp) {
    errors.minExperience = 'Minimum experience cannot exceed maximum experience.';
  }

  const minSal = input.minSalary !== '' ? Number(input.minSalary) : undefined;
  const maxSal = input.maxSalary !== '' ? Number(input.maxSalary) : undefined;
  if (minSal !== undefined && (Number.isNaN(minSal) || minSal < 0)) {
    errors.minSalary = 'Minimum salary must be a valid non-negative number.';
  }
  if (maxSal !== undefined && (Number.isNaN(maxSal) || maxSal < 0)) {
    errors.maxSalary = 'Maximum salary must be a valid non-negative number.';
  }
  if (minSal !== undefined && maxSal !== undefined && minSal > maxSal) {
    errors.minSalary = 'Minimum salary cannot exceed maximum salary.';
  }

  return errors;
}

/**
 * Maps NestJS class-validator error messages into user-friendly field-level errors.
 */
export function mapBackendValidationErrors(err: unknown): ValidationResult {
  const fieldErrors: JobFieldErrors = {};

  if (!axios.isAxiosError(err)) {
    return {
      fieldErrors,
      generalError: 'Unable to save job. Please check your connection and try again.',
    };
  }

  const rawMessage = (err.response?.data as { message?: string | string[] } | undefined)
    ?.message;

  if (!rawMessage) {
    return {
      fieldErrors,
      generalError: 'Unable to update the job. Please try again.',
    };
  }

  const messages = Array.isArray(rawMessage) ? rawMessage : [rawMessage];
  const unmapped: string[] = [];

  for (const msg of messages) {
    const lower = msg.toLowerCase();

    if (lower.startsWith('title ')) {
      fieldErrors.title = 'Job title must be between 3 and 150 characters.';
    } else if (lower.startsWith('categoryid ')) {
      fieldErrors.categoryId = 'Please select a valid job category.';
    } else if (lower.startsWith('summary ')) {
      fieldErrors.summary = 'Job summary must be between 10 and 300 characters.';
    } else if (lower.startsWith('description ')) {
      fieldErrors.description = 'Job description must be at least 20 characters.';
    } else if (lower.startsWith('numberofopenings ')) {
      fieldErrors.numberOfOpenings = 'Number of openings must be at least 1.';
    } else if (lower.includes('minsalary') || lower.includes('minimum salary')) {
      fieldErrors.minSalary = 'Minimum salary cannot exceed maximum salary.';
    } else if (lower.includes('maxsalary')) {
      fieldErrors.maxSalary = 'Maximum salary must be a valid non-negative number.';
    } else if (lower.includes('minexperience') || lower.includes('minimum experience')) {
      fieldErrors.minExperience = 'Minimum experience cannot exceed maximum experience.';
    } else if (lower.startsWith('locations')) {
      fieldErrors.cities = 'Please provide valid city names for all locations.';
    } else if (lower.startsWith('skills')) {
      fieldErrors.skills = 'Invalid skill data. Please review your skills.';
    } else if (lower.startsWith('responsibilities')) {
      fieldErrors.responsibilities =
        'Each responsibility must be at least 5 characters.';
    } else if (lower.startsWith('qualifications')) {
      fieldErrors.qualifications = 'Please review your qualification entries.';
    } else if (lower.startsWith('benefits')) {
      fieldErrors.benefits = 'Please review your benefit entries.';
    } else if (lower.startsWith('hiringstages')) {
      fieldErrors.hiringStages = 'Please review your hiring stage entries.';
    } else if (lower.startsWith('screeningquestions')) {
      fieldErrors.screeningQuestions =
        'Please review your screening questions and options.';
    } else {
      unmapped.push(msg);
    }
  }

  return {
    fieldErrors,
    generalError: unmapped.length > 0 ? unmapped.join(' ') : null,
  };
}
