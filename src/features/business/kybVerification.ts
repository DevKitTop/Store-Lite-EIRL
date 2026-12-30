// =====================================================
// KYB VERIFICATION HELPERS (server-side)
// =====================================================
// Shared, pure helpers used by the server actions that verify seller identity
// (RUC + legal representative) and phone ownership (WhatsApp OTP). They keep
// normalization and evidence shapes consistent between the verification step
// and business creation, which re-validates every proof server-side.
// =====================================================

import type {
  KybBusinessAuthorizationEvidence,
  KybDocumentedAuthorizationEvidence,
  KybIdentityEvidence,
  KybPersonalIdentityEvidence,
} from '@/core/database/schema/verification';

/** How long a server-side RUC identity verification remains valid. */
export const KYB_IDENTITY_VALIDITY_MS = 24 * 60 * 60 * 1000;

/** How long a verified WhatsApp OTP remains valid for business creation. */
export const KYB_PHONE_VALIDITY_MS = 24 * 60 * 60 * 1000;

/** How long a server-side personal DNI identity verification remains valid. */
export const KYB_PERSONAL_IDENTITY_VALIDITY_MS = 24 * 60 * 60 * 1000;

/** Normalize a person/company name for tolerant matching. */
export function normalizeKybName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tolerant name match: the user input's words must all appear in the expected
 * SUNAT name, and at most one expected word may be omitted (same tolerance the
 * wizard applies client-side).
 */
export function kybNameMatches(
  input: string | null | undefined,
  expected: string | null | undefined,
) {
  if (!input || !expected) return false;
  const inputNorm = normalizeKybName(input);
  const expectedNorm = normalizeKybName(expected);
  if (!inputNorm || !expectedNorm) return false;
  if (inputNorm === expectedNorm) return true;

  const inputWords = inputNorm.split(' ').filter(Boolean);
  const expectedWords = expectedNorm.split(' ').filter(Boolean);
  const allInputWordsPresent = inputWords.every((word) => expectedWords.includes(word));
  const missingExpectedWords = expectedWords.filter((word) => !inputWords.includes(word));
  return allInputWordsPresent && missingExpectedWords.length <= 1;
}

/** Reduce a phone input (`+51999888777`, `51999888777`, `999888777`) to the 9-digit identifier. */
export function toPhoneIdentifier(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('51')) {
    return digits.slice(2);
  }
  if (digits.length > 9) {
    return digits.slice(-9);
  }
  return digits;
}

/** Reduce a RUC/DNI input to digits only (mirrors the DB unique-index expression). */
export function normalizeDocumentNumber(input: string): string {
  return input.replace(/\D/g, '');
}

/** Reduce a personal DNI input to digits only. */
export function normalizeDni(input: string): string {
  return input.replace(/\D/g, '');
}

/**
 * Build the full personal name from JSON.pe DNI fields (nombres + apellidos)
 * or from a stored personal identity row.
 */
export function buildPersonalFullName(info: {
  nombres?: string | null;
  apellidoPaterno?: string | null;
  apellidoMaterno?: string | null;
}): string {
  return [info.nombres, info.apellidoPaterno, info.apellidoMaterno]
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(' ')
    .trim();
}

/** Tolerant, order-independent name comparison between two full names. */
export function nameMatchesEitherWay(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a || !b) return false;
  return kybNameMatches(a, b) || kybNameMatches(b, a);
}

/** All stored representations a given phone input may match in `businesses.whatsapp_number`. */
export function phoneLookupVariants(input: string): string[] {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  const identifier = toPhoneIdentifier(trimmed);
  const variants = new Set<string>([
    trimmed,
    digits,
    identifier,
    `+51${identifier}`,
    `51${identifier}`,
  ]);
  variants.delete('');
  return Array.from(variants);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

/** Extract the representative's name from a JSON.pe representative entry. */
export function representativeName(rep: unknown): string {
  const record = asRecord(rep);
  const candidates = [record.nombre, record.nombre_completo, record.razon_social];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate;
    }
  }
  return '';
}

/** True when `legalRepName` matches any representative returned by JSON.pe. */
export function matchesAnyRepresentative(
  legalRepName: string | null | undefined,
  representatives: unknown,
): boolean {
  if (!Array.isArray(representatives)) return false;
  return representatives.some((rep) => kybNameMatches(legalRepName, representativeName(rep)));
}

/** Extract the document number from a JSON.pe representative entry (digits only). */
export function representativeDocumentNumber(rep: unknown): string {
  const record = asRecord(rep);
  const candidates = [
    record.numero_de_documento,
    record.numero_documento,
    record.documento,
    record.dni,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const digits = candidate.replace(/\D/g, '');
      if (digits) return digits;
    }
  }
  return '';
}

/** True when an ISO timestamp is present, in the past (small skew allowed) and fresh. */
export function isFreshIsoTimestamp(
  value: string | null | undefined,
  nowMs: number,
  maxAgeMs: number,
): boolean {
  if (!value) return false;
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return false;
  return ts <= nowMs + 60_000 && nowMs - ts <= maxAgeMs;
}

/** Build the personal-identity evidence recorded after a JSON.pe DNI lookup. */
export function buildPersonalIdentityEvidence(
  info: { dni: string; nombreCompleto: string },
  verifiedAt: Date,
): KybPersonalIdentityEvidence {
  return {
    status: 'verified',
    dni: normalizeDni(info.dni),
    nombreCompleto: info.nombreCompleto.trim(),
    verifiedAt: verifiedAt.toISOString(),
  };
}

export interface MatchedRepresentative {
  name: string;
  matchedBy: 'document' | 'name';
}

/**
 * Find the registered representative a verified personal identity corresponds
 * to: first by document number (when JSON.pe returned the full number),
 * otherwise by a tolerant name match in either direction.
 */
export function findMatchingRepresentative(
  representatives: unknown,
  identity: { dni?: string | null; nombreCompleto?: string | null },
): MatchedRepresentative | null {
  if (!Array.isArray(representatives)) return null;
  const dni = normalizeDni(identity.dni ?? '');
  const fullName = identity.nombreCompleto ?? '';

  for (const rep of representatives) {
    const repDni = representativeDocumentNumber(rep);
    if (dni && repDni && repDni === dni) {
      return { name: representativeName(rep), matchedBy: 'document' };
    }
  }
  for (const rep of representatives) {
    if (nameMatchesEitherWay(fullName, representativeName(rep))) {
      return { name: representativeName(rep), matchedBy: 'name' };
    }
  }
  return null;
}

/**
 * True when a personal identity (DNI + full name) corresponds to a
 * registered legal representative: by document number when JSON.pe returned
 * the full (unmasked) number, otherwise by name.
 */
export function matchesRepresentativeIdentity(
  representatives: unknown,
  identity: { dni?: string | null; nombreCompleto?: string | null },
): boolean {
  return findMatchingRepresentative(representatives, identity) !== null;
}

/**
 * Evaluate the business-authorization dimension from the verified personal
 * identity against the RUC holder (natural) or registered representatives
 * (juridica). A non-matching identity requires documented authorization, which
 * is never inferred from the name alone.
 */
export function evaluateBusinessAuthorization(params: {
  personType: 'natural' | 'juridica';
  razonSocial?: string | null;
  representatives?: unknown;
  personalIdentity?: {
    status?: string | null;
    dni?: string | null;
    nombreCompleto?: string | null;
  } | null;
  documentedAuthorization?: KybDocumentedAuthorizationEvidence | null;
  updatedAt?: Date;
}): KybBusinessAuthorizationEvidence {
  const updatedAt = (params.updatedAt ?? new Date()).toISOString();
  const identity = params.personalIdentity;
  const documented = params.documentedAuthorization ?? null;

  if (!identity || identity.status !== 'verified' || !identity.nombreCompleto) {
    return {
      status: 'unverified',
      basis: 'none',
      matchedBy: null,
      representativeName: null,
      documentationPath: null,
      updatedAt,
    };
  }

  let derived: Pick<
    KybBusinessAuthorizationEvidence,
    'status' | 'basis' | 'matchedBy' | 'representativeName'
  >;

  if (params.personType === 'natural') {
    derived = nameMatchesEitherWay(identity.nombreCompleto, params.razonSocial)
      ? { status: 'holder', basis: 'ruc_holder', matchedBy: 'name', representativeName: null }
      : {
          status: 'documentation_required',
          basis: 'none',
          matchedBy: null,
          representativeName: null,
        };
  } else {
    const matched = findMatchingRepresentative(params.representatives, identity);
    derived = matched
      ? {
          status: 'representative',
          basis: 'registered_representative',
          matchedBy: matched.matchedBy,
          representativeName: matched.name || null,
        }
      : {
          status: 'documentation_required',
          basis: 'none',
          matchedBy: null,
          representativeName: null,
        };
  }

  if (derived.status !== 'documentation_required') {
    return { ...derived, documentationPath: null, updatedAt };
  }

  // A platform-admin-approved documented authorization only applies to the
  // exact DNI it was submitted for: a changed personal identity invalidates it.
  const identityDni = normalizeDni(identity.dni ?? '');
  const approvedForIdentity = Boolean(
    documented &&
    documented.status === 'approved' &&
    documented.path &&
    identityDni &&
    documented.dni === identityDni,
  );
  if (approvedForIdentity && documented) {
    return {
      status: 'representative',
      basis: 'documented_power',
      matchedBy: null,
      representativeName: null,
      documentationPath: documented.path,
      updatedAt,
    };
  }

  const pendingPath =
    documented && documented.status === 'submitted' && documented.path ? documented.path : null;

  return {
    status: 'documentation_required',
    basis: 'none',
    matchedBy: null,
    representativeName: null,
    documentationPath: pendingPath,
    updatedAt,
  };
}

/**
 * Build the persisted evidence object stored in `kyb_identity_verifications`.
 * It keeps the commercial (RUC) data plus the separate personal-identity and
 * business-authorization dimensions.
 */
export function buildIdentityEvidence(params: {
  userId: string;
  taxId: string;
  personType: 'natural' | 'juridica';
  rucStatus: string | null | undefined;
  rucCondition: string | null | undefined;
  razonSocial: string | null | undefined;
  address: string | null | undefined;
  departamento: string | null | undefined;
  provincia: string | null | undefined;
  distrito: string | null | undefined;
  representatives: unknown[];
  personalIdentity?: KybPersonalIdentityEvidence | null;
  documentedAuthorization?: KybDocumentedAuthorizationEvidence | null;
  verifiedAt: Date;
}): KybIdentityEvidence {
  const representatives = Array.isArray(params.representatives) ? params.representatives : [];
  const authorization = evaluateBusinessAuthorization({
    personType: params.personType,
    razonSocial: params.razonSocial,
    representatives,
    personalIdentity: params.personalIdentity ?? null,
    documentedAuthorization: params.documentedAuthorization ?? null,
    updatedAt: params.verifiedAt,
  });

  return {
    userId: params.userId,
    taxId: params.taxId,
    personType: params.personType,
    rucStatus: params.rucStatus ?? null,
    rucCondition: params.rucCondition ?? null,
    razonSocial: params.razonSocial ?? null,
    address: params.address ?? null,
    departamento: params.departamento ?? null,
    provincia: params.provincia ?? null,
    distrito: params.distrito ?? null,
    representatives,
    ...(params.personalIdentity ? { personalIdentity: params.personalIdentity } : {}),
    ...(params.documentedAuthorization
      ? { documentedAuthorization: params.documentedAuthorization }
      : {}),
    authorization,
    verifiedAt: params.verifiedAt.toISOString(),
  };
}
