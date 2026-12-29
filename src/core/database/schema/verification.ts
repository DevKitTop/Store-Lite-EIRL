// =====================================================
// DRIZZLE ORM SCHEMA - Virtual Stores Platform
// TABLE: verification_otps (Twilio WhatsApp OTP)
// =====================================================
// NOTA: code_hash almacena HMAC-SHA256 del código OTP
// NUNCA se almacena el código en texto plano.
// =====================================================

import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// =====================================================
// TABLE: verification_otps
// =====================================================

export const verificationOtps = pgTable(
  'verification_otps',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    identifier: text('identifier').notNull(), // phone number or email
    codeHash: text('code_hash').notNull(), // HMAC-SHA256 del OTP (nunca texto plano)
    type: text('type', { enum: ['phone', 'email'] }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    verified: boolean('verified').notNull().default(false),
    // SL-02: every OTP request/verification is bound to the authenticated user.
    userId: uuid('user_id'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    identifierIdx: index('verification_otps_identifier_idx').on(table.identifier),
    expiresAtIdx: index('verification_otps_expires_at_idx').on(table.expiresAt),
    userIdIdx: index('verification_otps_user_id_idx').on(table.userId),
    lookupIdx: index('verification_otps_lookup_idx').on(
      table.identifier,
      table.userId,
      table.verified,
    ),
  }),
);

export type VerificationOtp = typeof verificationOtps.$inferSelect;
export type NewVerificationOtp = typeof verificationOtps.$inferInsert;

// =====================================================
// TABLE: kyb_identity_verifications
// =====================================================
// Server-side record of a RUC identity verification completed by an
// authenticated user. Business creation requires a fresh, matching record
// before it may mark the business as `verified`.
// =====================================================

export type KybPersonalIdentityStatus = 'verified' | 'unverified';

export type KybBusinessAuthorizationStatus =
  | 'holder'
  | 'representative'
  | 'documentation_required'
  | 'unverified';

export type KybBusinessAuthorizationBasis =
  | 'ruc_holder'
  | 'registered_representative'
  | 'documented_power'
  | 'none';

export interface KybPersonalIdentityEvidence {
  status: KybPersonalIdentityStatus;
  dni: string | null;
  nombreCompleto: string | null;
  verifiedAt: string | null;
}

export interface KybBusinessAuthorizationEvidence {
  status: KybBusinessAuthorizationStatus;
  basis: KybBusinessAuthorizationBasis;
  matchedBy: 'document' | 'name' | null;
  representativeName: string | null;
  /** Private path of the authorization document (submitted/approved) or null. */
  documentationPath: string | null;
  updatedAt: string | null;
}

export type KybDocumentedAuthorizationStatus = 'submitted' | 'approved' | 'rejected';

/**
 * Documented-authorization evidence (e.g. a power of attorney or authorization
 * letter) bound to the exact verified personal-identity DNI it was submitted
 * for. The file lives in the private `kyb-documents` bucket; approval is an
 * explicit platform-admin review and is never inferred automatically.
 */
export interface KybDocumentedAuthorizationEvidence {
  status: KybDocumentedAuthorizationStatus;
  path: string;
  dni: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface KybIdentityEvidence {
  userId: string;
  taxId: string;
  personType: 'natural' | 'juridica';
  rucStatus: string | null;
  rucCondition: string | null;
  razonSocial: string | null;
  address: string | null;
  departamento: string | null;
  provincia: string | null;
  distrito: string | null;
  representatives: unknown[];
  /** Personal DNI proof (addition from SL-02.2; absent on legacy rows). */
  personalIdentity?: KybPersonalIdentityEvidence;
  /** Derived authorization state against the RUC holder/representatives. */
  authorization?: KybBusinessAuthorizationEvidence;
  /** Documented-authorization submission/review (absent on legacy rows). */
  documentedAuthorization?: KybDocumentedAuthorizationEvidence;
  verifiedAt: string;
}

export const kybIdentityVerifications = pgTable(
  'kyb_identity_verifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    taxId: text('tax_id').notNull(),
    personType: text('person_type', { enum: ['natural', 'juridica'] }),
    rucStatus: text('ruc_status'),
    rucCondition: text('ruc_condition'),
    razonSocial: text('razon_social'),
    evidence: jsonb('evidence')
      .$type<KybIdentityEvidence>()
      .notNull()
      .default({} as KybIdentityEvidence),
    verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userTaxIdx: uniqueIndex('kyb_identity_verifications_user_tax_idx').on(
      table.userId,
      table.taxId,
    ),
  }),
);

export type KybIdentityVerification = typeof kybIdentityVerifications.$inferSelect;
export type NewKybIdentityVerification = typeof kybIdentityVerifications.$inferInsert;
