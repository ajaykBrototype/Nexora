import { z } from 'zod';

export const companyInfoSchema = z.object({
  legalBusinessName: z
    .string()
    .trim()
    .min(2, 'Legal business name must be at least 2 characters')
    .max(120, 'Legal business name must not exceed 120 characters'),
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name / DBA must be at least 2 characters')
    .max(100, 'Display name must not exceed 100 characters'),
  website: z
    .string()
    .trim()
    .min(1, 'Corporate website URL is required')
    .refine(
      (val) => {
        try {
          const url = val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`;
          new URL(url);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'Please enter a valid website URL (e.g. https://example.com)' },
    ),
  companySize: z.string().min(1, 'Please select your organization size'),
  industrySector: z.string().min(1, 'Please select an industry sector'),
  logoUrl: z.string().optional(),
  logoFileName: z.string().optional(),
});

export type CompanyInfoFormData = z.infer<typeof companyInfoSchema>;
