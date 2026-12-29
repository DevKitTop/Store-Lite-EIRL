// =====================================================
// KYB SCHEMAS (Zod Validation)
// =====================================================
// Description: Validation schemas for KYB verification flow
// =====================================================

import { z } from 'zod';

// Helper regex
const rucRegex = /^\d{11}$/;
const dniRegex = /^\d{8}$/;
const phoneRegex = /^9\d{8}$/; // Peru mobile format

// =====================================================
// Step1: RUC/DNI Validation
// =====================================================

export const VerifyIdentitySchema = z.object({
  personType: z.enum(['natural', 'juridica']).optional(), // ← BACKEND AUTO-DETECTS if not provided
  // If natural, validate DNI (8 digits). If juridica, validate RUC (11 digits)
  documentNumber: z.string().refine(
    (val) => {
      if (val.length === 8) return dniRegex.test(val);
      if (val.length === 11) return rucRegex.test(val);
      return false;
    },
    { message: 'Invalid document number length (must be 8 or 11 digits)' },
  ),
});

export type VerifyIdentityInput = z.infer<typeof VerifyIdentitySchema>;

// =====================================================
// Step1b: Personal Identity (DNI) Validation
// =====================================================

export const VerifyPersonalIdentitySchema = z.object({
  taxId: z.string().regex(rucRegex, 'RUC must be 11 digits'),
  dni: z.string().regex(dniRegex, 'DNI must be 8 digits'),
  fullName: z.string().trim().min(3, 'Full name is required'),
});

export type VerifyPersonalIdentityInput = z.infer<typeof VerifyPersonalIdentitySchema>;

// =====================================================
// Step1c: Documented Authorization (private upload + admin review)
// =====================================================

export const UploadAuthorizationDocumentSchema = z.object({
  taxId: z.string().regex(rucRegex, 'RUC must be 11 digits'),
});

export type UploadAuthorizationDocumentInput = z.infer<typeof UploadAuthorizationDocumentSchema>;

export const ReviewAuthorizationDocumentSchema = z.object({
  verificationId: z.string().uuid('Verification id must be a UUID'),
  decision: z.enum(['approved', 'rejected']),
});

export type ReviewAuthorizationDocumentInput = z.infer<typeof ReviewAuthorizationDocumentSchema>;

export const GetAuthorizationDocumentUrlSchema = z.object({
  verificationId: z.string().uuid('Verification id must be a UUID'),
});

export type GetAuthorizationDocumentUrlInput = z.infer<typeof GetAuthorizationDocumentUrlSchema>;

// =====================================================
// Step 2: Representative Data
// =====================================================

export const VerifyRepresentativeSchema = z.object({
  businessId: z.string().uuid(), // Temp ID or real ID
  dni: z.string().regex(dniRegex, 'DNI must be 8 digits'),
  fullName: z.string().min(3, 'Full name is required'),
  // Additional business data (for juridica)
  businessName: z.string().optional(),
  address: z.string().optional(),
  department: z.string().optional(),
  province: z.string().optional(),
  district: z.string().optional(),
});

export type VerifyRepresentativeInput = z.infer<typeof VerifyRepresentativeSchema>;

// =====================================================
// Step 3: OTP Request & Verification
// =====================================================

export const RequestOtpSchema = z.object({
  identifier: z.string().regex(phoneRegex, 'Must be a valid Peruvian phone number (9XXXXXXXXX)'),
  type: z.enum(['phone', 'email']).default('phone'),
  // Country prefix for Twilio formatting (e.g. "+51" for Peru)
  // Only used server-side for Twilio — the DB stores the raw identifier
  countryPrefix: z.string().default('+51'),
});

export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;

export const VerifyOtpSchema = z.object({
  identifier: z.string(),
  code: z.string().length(6, 'OTP must be 6 digits'),
  countryPrefix: z.string().default('+51'),
});

export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
