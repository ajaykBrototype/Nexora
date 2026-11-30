import { z } from 'zod';

export const uploadedDocumentMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number().max(10 * 1024 * 1024, 'File size must not exceed 10 MB'),
  type: z.string().refine(
    (t) => ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'].includes(t),
    'File format must be PDF, PNG, or JPG',
  ),
  uploadedAt: z.string(),
  status: z.enum(['UPLOADED_PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'RESUBMISSION_REQUIRED']),
  fileUrl: z.string().optional(),
});

export const companyDocsSchema = z.object({
  businessRegistrationCert: uploadedDocumentMetaSchema.nullable().refine((val) => val !== null, {
    message: 'Business Registration Certificate is required',
  }),
  taxRegistrationCert: uploadedDocumentMetaSchema.nullable(),
  companyAddressProof: uploadedDocumentMetaSchema.nullable().refine((val) => val !== null, {
    message: 'Company Address Proof document is required',
  }),
  authorizedSignatoryDoc: uploadedDocumentMetaSchema.nullable().optional(),
});

export type CompanyDocsFormData = z.infer<typeof companyDocsSchema>;
