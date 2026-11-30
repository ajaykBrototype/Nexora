import { z } from 'zod';

// Exactly 10 digits for Indian mobile/corporate phone number (optional +91 or 0 prefix allowed or plain 10 digits)
const indianPhoneRegex = /^(?:(?:\+|0{0,2})91(\s*[-]\s*)?|[0]?)?[6789]\d{9}$/;
const indianPinRegex = /^[1-9][0-9]{5}$/;

export const legalDetailsIndiaSchema = z.object({
  country: z.literal('IN').default('IN'),
  cinOrLlpin: z
    .string()
    .trim()
    .min(1, 'CIN or LLPIN is required')
    .max(30, 'CIN / LLPIN must not exceed 30 characters'),
  gstin: z
    .string()
    .trim()
    .max(15, 'GSTIN must not exceed 15 characters')
    .optional()
    .or(z.literal('')),
  dateOfIncorporation: z
    .string()
    .min(1, 'Date of incorporation is required'),
  legalEntityType: z
    .string()
    .min(1, 'Please select legal entity structure'),
  registeredOfficeAddress: z
    .string()
    .trim()
    .min(5, 'Registered office address is required'),
  state: z
    .string()
    .trim()
    .min(2, 'State is required'),
  city: z
    .string()
    .trim()
    .min(2, 'City is required'),
  pinCode: z
    .string()
    .trim()
    .regex(indianPinRegex, 'PIN Code must be exactly 6 numeric digits (e.g. 560001)'),
  complianceEmail: z
    .string()
    .trim()
    .email('Please enter a valid corporate compliance email'),
  corporatePhone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, 'Corporate Phone must be a valid 10-digit mobile/phone number (e.g. 9876543210)'),
});

export const companyLegalSchema = legalDetailsIndiaSchema;

export type CompanyLegalFormData = z.infer<typeof companyLegalSchema>;
