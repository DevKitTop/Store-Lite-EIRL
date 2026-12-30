'use server';

import { env } from '@/config/env';
import { generateAvailableBusinessSlug } from '@/core/business/slug';
import { db } from '@/core/database/client';
import {
  businesses,
  businessSettings,
  businessSubscriptions,
  kybIdentityVerifications,
  profiles,
  verificationOtps,
} from '@/core/database/schema';
import {
  createDefaultStorefrontLayout,
  createDefaultStorefrontTheme,
  mergeStorefrontLayoutIntoPreferences,
  mergeStorefrontThemeIntoPreferences,
  normalizeStorefrontTheme,
} from '@/core/storefront';
import { canonicalizeStorefrontThemePatterns } from '@/core/storefront/patternCatalog';
import {
  evaluateBusinessAuthorization,
  isFreshIsoTimestamp,
  KYB_IDENTITY_VALIDITY_MS,
  KYB_PERSONAL_IDENTITY_VALIDITY_MS,
  KYB_PHONE_VALIDITY_MS,
  kybNameMatches,
  matchesAnyRepresentative,
  normalizeDocumentNumber,
  phoneLookupVariants,
  toPhoneIdentifier,
} from '@/features/business/kybVerification';
import { captureEvent } from '@/lib/analytics/capture';
import { AnalyticsEvents } from '@/lib/analytics/taxonomy';
import { sendPromotionWelcomeEmail } from '@/lib/email/promotionEmails';
import { logger, toErrorDetail } from '@/lib/logger';
import { checkRateLimitFailClosed } from '@/lib/rateLimit';
import { generateBusinessSlug } from '@/shared/utils/slugify';
import { createServerClient } from '@supabase/ssr';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { cookies } from 'next/headers';

const TAX_ID_UNIQUE_CONSTRAINT = 'businesses_tax_id_normalized_uidx';
const PHONE_UNIQUE_CONSTRAINT = 'businesses_whatsapp_normalized_uidx';

/**
 * True when the error (or a wrapped cause) is a PostgreSQL unique violation.
 * Optionally matches a specific constraint name so we can return the correct
 * duplicate message when two concurrent creations race past the app check.
 */
function isUniqueViolation(error: unknown, constraintName: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const record = current as {
      code?: unknown;
      constraint_name?: unknown;
      constraint?: unknown;
      message?: unknown;
      cause?: unknown;
    };
    if (record.code === '23505') {
      if (
        record.constraint_name === constraintName ||
        record.constraint === constraintName ||
        (typeof record.message === 'string' && record.message.includes(constraintName))
      ) {
        return true;
      }
    }
    current = record.cause;
  }
  return false;
}

async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export type TaxIdCheckUnavailableReason =
  | 'invalid_tax_id'
  | 'unauthenticated'
  | 'rate_limited'
  | 'store_unavailable';

export type CheckTaxIdExistsResult =
  | { status: 'checked'; exists: boolean }
  | { status: 'unavailable'; exists: null; reason: TaxIdCheckUnavailableReason };

/**
 * Checks whether a given taxId (RUC) is already registered in the platform.
 * Called from the client during RUC verification (Step 1) for immediate UX feedback.
 *
 * SL-02: requires an authenticated session and is rate-limited per user so the
 * action cannot be used anonymously as a RUC existence oracle.
 * SL-02.2: a failed check (auth, rate limit, PostgreSQL error) is reported as an
 * explicit `unavailable` result — never as `exists: false` (which the client
 * would read as "RUC available").
 */
export async function checkTaxIdExistsAction(taxId: string): Promise<CheckTaxIdExistsResult> {
  if (!taxId || taxId.trim().length === 0) {
    return { status: 'unavailable', exists: null, reason: 'invalid_tax_id' };
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return { status: 'unavailable', exists: null, reason: 'unauthenticated' };
  }

  // Fail-closed shared rate limit: if Postgres is unavailable we do not fall
  // back to a per-instance counter; the lookup stops here.
  let rate: { allowed: boolean; unavailable?: boolean };
  try {
    rate = await checkRateLimitFailClosed(`kyb-taxid:${user.id}`, {
      windowMs: 60 * 1000,
      maxRequests: 20,
    });
  } catch (error) {
    logger.error('checkTaxIdExistsAction: rate limit store failed', {
      error: toErrorDetail(error),
    });
    return { status: 'unavailable', exists: null, reason: 'store_unavailable' };
  }
  if (rate.unavailable) {
    return { status: 'unavailable', exists: null, reason: 'store_unavailable' };
  }
  if (!rate.allowed) {
    return { status: 'unavailable', exists: null, reason: 'rate_limited' };
  }

  const normalizedTaxId = normalizeDocumentNumber(taxId);
  if (!normalizedTaxId) {
    return { status: 'unavailable', exists: null, reason: 'invalid_tax_id' };
  }

  try {
    const existing = await db.query.businesses.findFirst({
      where: sql`regexp_replace(${businesses.taxId}, '[^0-9]', '', 'g') = ${normalizedTaxId}`,
      columns: { id: true },
    });
    return { status: 'checked', exists: !!existing };
  } catch (error) {
    logger.error('checkTaxIdExistsAction: database lookup failed', {
      error: toErrorDetail(error),
    });
    return { status: 'unavailable', exists: null, reason: 'store_unavailable' };
  }
}

interface ServerVerificationResult {
  status: 'verified' | 'pending' | 'unverified';
  verificationData: Record<string, unknown>;
}

/**
 * SL-02: derive the business verification status exclusively from server-side
 * evidence bound to the authenticated user: three separate dimensions —
 *   1. commercialData: fresh, ACTIVE/HABIDO RUC identity verification for this
 *      user + taxId;
 *   2. personalIdentity: fresh DNI proof (`getDniInfo`) for this user;
 *   3. businessAuthorization: the DNI identity corresponds to the RUC holder
 *      (persona natural) or a registered representative (persona jurídica);
 *      otherwise documented authorization is required.
 * Plus the fresh verified WhatsApp OTP for this user + phone.
 * `verified` requires every dimension; a direct POST with arbitrary
 * RUC/phone/DNI yields `unverified`/`pending` (never `verified`).
 */
async function resolveServerVerification(params: {
  userId: string;
  taxId: string;
  personType: 'natural' | 'juridica';
  legalRepName: string;
  phone: string;
}): Promise<ServerVerificationResult> {
  const now = Date.now();

  const identityRow = await db.query.kybIdentityVerifications.findFirst({
    where: and(
      eq(kybIdentityVerifications.userId, params.userId),
      sql`regexp_replace(${kybIdentityVerifications.taxId}, '[^0-9]', '', 'g') = ${normalizeDocumentNumber(params.taxId)}`,
    ),
  });

  const identityOwnedByUser = Boolean(identityRow && identityRow.userId === params.userId);
  const identityFresh = Boolean(
    identityOwnedByUser &&
    identityRow &&
    now - identityRow.verifiedAt.getTime() <= KYB_IDENTITY_VALIDITY_MS,
  );
  const rucActive = identityRow?.rucStatus === 'ACTIVO' && identityRow?.rucCondition === 'HABIDO';
  const personTypeMatches =
    !identityRow?.personType || identityRow.personType === params.personType;

  // ── 1. Commercial data (RUC) ───────────────────────────────────────────
  const commercialVerified = Boolean(
    identityOwnedByUser && identityFresh && rucActive && personTypeMatches,
  );

  // ── 2. Personal identity (DNI via JSON.pe) ─────────────────────────────
  const storedPersonalIdentity = identityRow?.evidence?.personalIdentity;
  const personalIdentityFresh = isFreshIsoTimestamp(
    storedPersonalIdentity?.verifiedAt,
    now,
    KYB_PERSONAL_IDENTITY_VALIDITY_MS,
  );
  const personalIdentityVerified = Boolean(
    identityOwnedByUser &&
    storedPersonalIdentity &&
    storedPersonalIdentity.status === 'verified' &&
    storedPersonalIdentity.dni &&
    storedPersonalIdentity.nombreCompleto &&
    personalIdentityFresh,
  );

  // ── 3. Business authorization ──────────────────────────────────────────
  const authorization = evaluateBusinessAuthorization({
    personType: params.personType,
    razonSocial: identityRow?.razonSocial,
    representatives: identityRow?.evidence?.representatives,
    personalIdentity: personalIdentityVerified ? storedPersonalIdentity : null,
    documentedAuthorization: identityRow?.evidence?.documentedAuthorization ?? null,
    updatedAt: new Date(now),
  });
  const authorizationVerified =
    authorization.status === 'holder' || authorization.status === 'representative';
  // A reviewed documented authorization replaces the requirement that the
  // user's name match a SUNAT representative: the admin approval is bound to
  // the verified DNI.
  const documentedPower =
    authorization.status === 'representative' && authorization.basis === 'documented_power';

  const representativeLinked = documentedPower
    ? true
    : params.personType === 'natural'
      ? kybNameMatches(params.legalRepName, identityRow?.razonSocial)
      : matchesAnyRepresentative(params.legalRepName, identityRow?.evidence?.representatives);
  const identityVerified = Boolean(
    commercialVerified && personalIdentityVerified && authorizationVerified && representativeLinked,
  );

  const otpRow = await db.query.verificationOtps.findFirst({
    where: and(
      inArray(verificationOtps.identifier, phoneLookupVariants(params.phone)),
      eq(verificationOtps.userId, params.userId),
      eq(verificationOtps.verified, true),
    ),
  });

  const otpOwnedByUser = Boolean(otpRow && otpRow.userId === params.userId);
  const otpMatchesPhone = Boolean(
    otpRow && toPhoneIdentifier(otpRow.identifier) === toPhoneIdentifier(params.phone),
  );
  const phoneFresh = Boolean(
    otpOwnedByUser &&
    otpMatchesPhone &&
    otpRow?.verifiedAt &&
    now - otpRow.verifiedAt.getTime() <= KYB_PHONE_VALIDITY_MS,
  );
  const phoneVerified = Boolean(phoneFresh);

  let status: ServerVerificationResult['status'] = 'unverified';
  if (identityVerified && phoneVerified) {
    status = 'verified';
  } else if (
    commercialVerified ||
    personalIdentityVerified ||
    authorizationVerified ||
    phoneVerified
  ) {
    status = 'pending';
  }

  const verificationData: Record<string, unknown> = {
    checkedAt: new Date(now).toISOString(),
    status,
    userId: params.userId,
    taxId: params.taxId,
    personType: params.personType,
    // Separate verification dimensions (SL-02.2)
    commercialData: {
      status: commercialVerified ? 'verified' : 'unverified',
      fresh: identityFresh,
      rucStatus: identityRow?.rucStatus ?? null,
      rucCondition: identityRow?.rucCondition ?? null,
      razonSocial: identityRow?.razonSocial ?? null,
      verifiedAt: identityRow?.verifiedAt.toISOString() ?? null,
    },
    personalIdentity: {
      status: personalIdentityVerified ? 'verified' : 'unverified',
      fresh: personalIdentityFresh,
      dni: storedPersonalIdentity?.dni ?? null,
      nombreCompleto: storedPersonalIdentity?.nombreCompleto ?? null,
      verifiedAt: storedPersonalIdentity?.verifiedAt ?? null,
    },
    businessAuthorization: {
      status: authorization.status,
      verified: authorizationVerified,
      basis: authorization.basis,
      matchedBy: authorization.matchedBy,
      representativeName: authorization.representativeName,
      documentationPath: authorization.documentationPath,
    },
    // Backwards-compatible blocks (existing UI/tests read these)
    identity: identityRow
      ? {
          verified: identityVerified,
          fresh: identityFresh,
          personType: identityRow.personType,
          rucStatus: identityRow.rucStatus,
          rucCondition: identityRow.rucCondition,
          razonSocial: identityRow.razonSocial,
          representatives: identityRow.evidence?.representatives ?? [],
          verifiedAt: identityRow.verifiedAt.toISOString(),
          personalIdentityVerified,
        }
      : null,
    representative: {
      name: params.legalRepName,
      linked: representativeLinked,
    },
    phone: otpRow
      ? {
          verified: phoneVerified,
          fresh: phoneFresh,
          identifier: otpRow.identifier,
          verifiedAt: otpRow.verifiedAt?.toISOString() ?? null,
        }
      : null,
  };

  return { status, verificationData };
}

export async function createBusinessAction(formData: FormData) {
  const user = await getAuthenticatedUser();

  if (!user) {
    return { error: 'Unauthorized' };
  }

  // 1.5 Ensure Profile Exists
  const userId = user.id;
  const userEmail = user.email ?? '';

  const existingProfile = await db.query.profiles.findFirst({
    where: eq(profiles.id, userId),
  });

  if (!existingProfile) {
    await db.insert(profiles).values({
      id: userId,
      email: userEmail,
      fullName:
        user.user_metadata.full_name ||
        user.user_metadata.name ||
        userEmail.split('@')[0] ||
        'Unknown User',
      avatarUrl: user.user_metadata.avatar_url,
    });
  }

  // 1.7 Check Business Limit (Max 3)
  const userBusinessesCount = await db.query.businesses.findMany({
    where: eq(businesses.ownerId, userId),
    columns: { id: true },
  });

  if (userBusinessesCount.length >= 3) {
    return {
      error: 'Has alcanzado el límite máximo de 3 negocios por cuenta.',
    };
  }

  // 1.8 Check for duplicate RUC / taxId (normalized digits, same as the
  // unique functional index `businesses_tax_id_normalized_uidx`).
  const incomingTaxId = (formData.get('taxId') as string | null)?.trim();
  const normalizedIncomingTaxId = incomingTaxId ? normalizeDocumentNumber(incomingTaxId) : '';
  if (normalizedIncomingTaxId) {
    const duplicateRuc = await db.query.businesses.findFirst({
      where: sql`regexp_replace(${businesses.taxId}, '[^0-9]', '', 'g') = ${normalizedIncomingTaxId}`,
      columns: { id: true },
    });
    if (duplicateRuc) {
      return {
        error:
          'Este RUC ya está registrado en la plataforma. Si creés que es un error, contactá al soporte.',
      };
    }
  }

  // 2. Validate Data using Zod
  const rawData = {
    commercialName: formData.get('commercialName'),
    personType: formData.get('personType'),
    country: formData.get('country'),
    taxId: formData.get('taxId'),
    sector: formData.get('sector'),
    description: formData.get('description'),
    city: formData.get('city'),
    departamento: formData.get('departamento'),
    provincia: formData.get('provincia'),
    distrito: formData.get('distrito'),
    address: formData.get('address'),
    phone: formData.get('phone'),
    email: formData.get('email'),
    legalRepName: formData.get('legalRepName'),
    legalRepRole: formData.get('legalRepRole'),
    legalRepPhone: formData.get('legalRepPhone'),
    legalRepEmail: formData.get('legalRepEmail'),
    storefrontTheme: formData.get('storefrontTheme'),
  };

  const { createBusinessSchema } = await import('@/features/business/schemas');
  const validationResult = createBusinessSchema.safeParse(rawData);

  if (!validationResult.success) {
    const firstError = validationResult.error.issues[0]?.message;
    return { error: firstError || 'Datos de entrada no válidos' };
  }

  const {
    commercialName,
    personType: rawPersonType,
    country,
    taxId,
    sector,
    description,
    city,
    departamento,
    provincia,
    distrito,
    address,
    phone,
    email,
    legalRepName,
    legalRepRole,
    legalRepPhone,
    legalRepEmail,
    storefrontTheme: rawStorefrontTheme,
  } = validationResult.data;

  // AUTO-DETECT personType if not provided (from RUC prefix)
  let personType = rawPersonType;
  if (!personType && taxId && taxId.length === 11) {
    // Detect from RUC prefix: "20" = juridica, else = natural
    personType = taxId.startsWith('20') ? 'juridica' : 'natural';
  }

  if (!personType) {
    return { error: 'No se pudo determinar el tipo de persona. Verifique el RUC/DNI.' };
  }

  const logoFile = formData.get('logo') as File | null;

  let storefrontTheme = createDefaultStorefrontTheme();

  if (typeof rawStorefrontTheme === 'string' && rawStorefrontTheme.trim().length > 0) {
    try {
      storefrontTheme = normalizeStorefrontTheme(
        canonicalizeStorefrontThemePatterns(JSON.parse(rawStorefrontTheme)),
      );
    } catch (error) {
      logger.warn('createBusinessAction: invalid theme payload, using default', {
        error: toErrorDetail(error),
      });
    }
  }

  if (!commercialName || commercialName.length < 3) {
    return { error: 'El nombre comercial es obligatorio.' };
  }

  // SL-02: server-side verification gate. A business is only created as
  // `verified` when complete proof exists for THIS user and THIS RUC/phone.
  const serverVerification = await resolveServerVerification({
    userId,
    taxId,
    personType,
    legalRepName,
    phone,
  });

  // SL-02: a WhatsApp number can belong to only one business. Comparison uses
  // the normalized 9-digit identifier, mirroring the DB unique index
  // `businesses_whatsapp_normalized_uidx`.
  const normalizedIncomingPhone = toPhoneIdentifier(phone);
  if (normalizedIncomingPhone.length >= 9) {
    const duplicatePhone = await db.query.businesses.findFirst({
      where: sql`right(regexp_replace(${businesses.whatsappNumber}, '[^0-9]', '', 'g'), 9) = ${normalizedIncomingPhone}`,
      columns: { id: true },
    });
    if (duplicatePhone) {
      return {
        error: 'Este número de WhatsApp ya está registrado en otro negocio.',
      };
    }
  }

  // 4. Generate Slug
  // Use 'store' as default type for slug generation if sector is generic
  const finalSlug = await generateAvailableBusinessSlug(() =>
    generateBusinessSlug(commercialName, 'store'),
  );

  logger.debug('createBusinessAction: initiating creation', { logoSize: logoFile?.size ?? 0 });

  try {
    // 5. Insert into Database — wrapped in a transaction so the limit check
    // and the insert are atomic. If anything fails, nothing gets committed.
    const { businessId, finalSlug: txSlug } = await db.transaction(async (tx) => {
      // Re-check limit inside the transaction to prevent race conditions
      const txBusinesses = await tx.query.businesses.findMany({
        where: eq(businesses.ownerId, userId),
        columns: { id: true },
      });

      if (txBusinesses.length >= 3) {
        throw new Error('LIMIT_EXCEEDED');
      }

      const [newBusiness] = await tx
        .insert(businesses)
        .values({
          ownerId: userId,
          name: commercialName,
          slug: finalSlug,
          taxId,
          personType,
          country,
          city,
          departamento,
          provincia,
          distrito,
          address,
          email,
          whatsappNumber: phone,
          description,
          legalRepName,
          legalRepRole,
          legalRepPhone,
          legalRepEmail,
          isActive: true,
          storeType: sector, // Map sector to storeType for now
          verificationStatus: serverVerification.status,
          verificationData: serverVerification.verificationData,
        })
        .returning({ id: businesses.id });

      const bizId = newBusiness.id;

      const preferencesWithLayout = mergeStorefrontLayoutIntoPreferences(
        {},
        createDefaultStorefrontLayout(),
      );
      const initialPreferences = mergeStorefrontThemeIntoPreferences(
        preferencesWithLayout,
        storefrontTheme,
      );

      await tx.insert(businessSettings).values({
        businessId: bizId,
        contrastLevel: 'standard',
        preferences: initialPreferences,
      });

      await tx.insert(businessSubscriptions).values({
        businessId: bizId,
        planType: 'lite',
        planStatus: 'active',
        planStartDate: new Date(),
        planEndDate: null,
        cancelAtPeriodEnd: false,
      });

      return { businessId: bizId, finalSlug };
    });

    logger.debug('createBusinessAction: transaction committed', {
      slug: txSlug,
    });

    // 6. Handle Logo Upload — OUTSIDE the transaction.
    // If it fails, the business is already created. We treat it as non-fatal.
    let logoWarning: string | undefined;

    if (logoFile && logoFile.size > 0) {
      try {
        logger.debug('createBusinessAction: preparing logo upload', {
          businessId,
        });

        const fileExt = logoFile.name.split('.').pop();
        const fileName = `${Date.now()}.${fileExt}`;
        const filePath = `logos/${businessId}/${fileName}`;

        const { createClient } = await import('@supabase/supabase-js');
        const adminStorage = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        });

        const arrayBuffer = await logoFile.arrayBuffer();
        const fileBuffer = Buffer.from(arrayBuffer);

        const { error: uploadError } = await adminStorage.storage
          .from('store-covers')
          .upload(filePath, fileBuffer, {
            contentType: logoFile.type || 'image/jpeg',
            upsert: true,
          });

        if (uploadError) {
          logger.error('[createBusinessAction] Logo upload failed (non-fatal):', {
            error: toErrorDetail(uploadError),
          });
          logoWarning = uploadError.message;
        } else {
          const {
            data: { publicUrl },
          } = adminStorage.storage.from('store-covers').getPublicUrl(filePath);

          logger.debug('createBusinessAction: logo uploaded', {
            publicUrl,
          });
          await db
            .update(businesses)
            .set({ logoUrl: publicUrl })
            .where(eq(businesses.id, businessId));
        }
      } catch (logoError) {
        logger.error('[createBusinessAction] Logo upload exception (non-fatal):', {
          error: toErrorDetail(logoError),
        });
        logoWarning = 'No se pudo subir el logo.';
      }
    }

    logger.debug('createBusinessAction: creation completed', {
      error: toErrorDetail(txSlug),
    });

    // Fire-and-forget: the business already exists, analytics cannot undo it.
    captureEvent(AnalyticsEvents.BUSINESS_CREATED, {
      business_id: businessId,
      slug: txSlug,
    }).catch(() => {});

    // New-owner welcome email (S13). Only the first business qualifies, so a
    // second/third business cannot resend the one-time acquisition message.
    if (userBusinessesCount.length === 0 && userEmail) {
      sendPromotionWelcomeEmail({
        ownerId: userId,
        ownerEmail: userEmail,
        ownerName:
          user.user_metadata.full_name ||
          user.user_metadata.name ||
          userEmail.split('@')[0] ||
          'there',
        businessName: commercialName,
        slug: txSlug,
      }).catch(() => {});
    }

    return { success: true, slug: txSlug, logoWarning };
  } catch (error) {
    if (error instanceof Error && error.message === 'LIMIT_EXCEEDED') {
      return { error: 'Has alcanzado el límite máximo de 3 negocios por cuenta.' };
    }
    // Concurrent creations can both pass the application-level checks and then
    // collide on the functional unique indexes. Return the same user-facing
    // duplicate message instead of a generic database error.
    if (isUniqueViolation(error, TAX_ID_UNIQUE_CONSTRAINT)) {
      return {
        error:
          'Este RUC ya está registrado en la plataforma. Si creés que es un error, contactá al soporte.',
      };
    }
    if (isUniqueViolation(error, PHONE_UNIQUE_CONSTRAINT)) {
      return {
        error: 'Este número de WhatsApp ya está registrado en otro negocio.',
      };
    }
    logger.error('[createBusinessAction] Top level catch block error:', {
      error: toErrorDetail(error),
    });
    return { error: 'Error al guardar los datos en la base de datos.' };
  }
}

export async function checkUserHasBusinessesAction() {
  const cookieStore = await cookies();

  const supabase = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { hasBusinesses: false };
  }

  const userBusinesses = await db.query.businesses.findMany({
    where: eq(businesses.ownerId, user.id),
    limit: 1,
  });

  return { hasBusinesses: userBusinesses.length > 0 };
}
