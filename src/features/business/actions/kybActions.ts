'use server';

import { env } from '@/config/env';
import { db } from '@/core/database/client';
import { businesses, kybIdentityVerifications, verificationOtps } from '@/core/database/schema';
import type { KybDocumentedAuthorizationEvidence } from '@/core/database/schema/verification';
import {
  GetAuthorizationDocumentUrlSchema,
  RequestOtpSchema,
  ReviewAuthorizationDocumentSchema,
  UploadAuthorizationDocumentSchema,
  VerifyIdentitySchema,
  VerifyOtpSchema,
  VerifyPersonalIdentitySchema,
} from '@/features/business/actions/kybSchemas';
import {
  buildIdentityEvidence,
  buildPersonalFullName,
  buildPersonalIdentityEvidence,
  evaluateBusinessAuthorization,
  nameMatchesEitherWay,
  normalizeDni,
  normalizeDocumentNumber,
  toPhoneIdentifier,
} from '@/features/business/kybVerification';
import { captureEvent } from '@/lib/analytics/capture';
import { AnalyticsEvents } from '@/lib/analytics/taxonomy';
import { getDniInfo, getRucInfo, getRucRepresentatives } from '@/lib/factiliza/client';
import { logger, toErrorDetail } from '@/lib/logger';
import { checkRateLimitFailClosed } from '@/lib/rateLimit';
import { createClient } from '@/lib/supabase/server';
import { checkOtpViaVerify, sendOtpViaVerify } from '@/lib/twilio/client';
import { createClient as createAdminSupabaseClient } from '@supabase/supabase-js';
import { and, desc, eq, gt, sql } from 'drizzle-orm';

// =====================================================
// HELPERS
// =====================================================

const OTP_WINDOW_MS = 5 * 60 * 1000;
const MAX_OTP_PER_IDENTIFIER = 3;
const MAX_OTP_PER_USER = 5;

// Shared (Postgres) limits for the expensive / brute-forceable operations.
// These are deliberately fail-closed: if the shared store is unavailable the
// operation stops instead of relying on a per-instance in-memory counter.
const IDENTITY_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxRequests: 10 };
const PERSONAL_IDENTITY_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxRequests: 10 };
const OTP_VERIFY_PHONE_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxRequests: 5 };
const OTP_VERIFY_USER_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxRequests: 10 };
const AUTHORIZATION_DOCUMENT_RATE_LIMIT = { windowMs: 15 * 60 * 1000, maxRequests: 10 };
const RATE_LIMIT_UNAVAILABLE_MESSAGE =
  'Servicio de verificación no disponible. Intenta nuevamente en unos minutos.';

// Private bucket holding authorization documents (power of attorney / letters).
const KYB_DOCUMENTS_BUCKET = 'kyb-documents';
const MAX_AUTHORIZATION_DOCUMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_AUTHORIZATION_DOCUMENT_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const ALLOWED_AUTHORIZATION_DOCUMENT_EXTENSIONS = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);
// Short-lived signed URL so an admin can inspect a private document.
const AUTHORIZATION_DOCUMENT_URL_TTL_SECONDS = 60;

function createKybStorageClient() {
  return createAdminSupabaseClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

type SharedLimitCheck = { ok: true } | { ok: false; unavailable: boolean; error: string };

async function checkSharedLimitFailClosed(
  keys: { key: string; config: { windowMs: number; maxRequests: number } }[],
  exceededMessage: string,
): Promise<SharedLimitCheck> {
  for (const { key, config } of keys) {
    const result = await checkRateLimitFailClosed(key, config);
    if (result.unavailable) {
      return { ok: false, unavailable: true, error: RATE_LIMIT_UNAVAILABLE_MESSAGE };
    }
    if (!result.allowed) {
      return { ok: false, unavailable: false, error: exceededMessage };
    }
  }
  return { ok: true };
}

/** Resolve the authenticated user id, or null when there is no valid session. */
async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Rate limiting: máx 3 solicitudes OTP por identifier cada 5 minutos.
 * Esto evita que quemen saldo de Twilio spammeando números.
 */
async function checkOtpRateLimit(
  identifier: string,
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const fiveMinutesAgo = new Date(Date.now() - OTP_WINDOW_MS);

  const recentCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(verificationOtps)
    .where(
      and(
        eq(verificationOtps.identifier, identifier),
        gt(verificationOtps.createdAt, fiveMinutesAgo),
      ),
    )
    .then((rows) => Number(rows[0]?.count ?? 0));

  if (recentCount >= MAX_OTP_PER_IDENTIFIER) {
    // Find when the oldest of the 3 OTPs was created to suggest retry time
    const oldest = await db
      .select({ createdAt: verificationOtps.createdAt })
      .from(verificationOtps)
      .where(
        and(
          eq(verificationOtps.identifier, identifier),
          gt(verificationOtps.createdAt, fiveMinutesAgo),
        ),
      )
      .orderBy(verificationOtps.createdAt)
      .limit(1);

    const retryAfter = oldest[0]?.createdAt
      ? Math.ceil((fiveMinutesAgo.getTime() - oldest[0].createdAt.getTime() + OTP_WINDOW_MS) / 1000)
      : 300;

    return { allowed: false, retryAfterSeconds: Math.max(retryAfter, 60) };
  }

  return { allowed: true };
}

/**
 * Per-user OTP rate limit: máx 5 solicitudes cada 5 minutos, regardless of the
 * identifiers used. Prevents an authenticated account from rotating phone
 * numbers to burn Twilio balance or probe numbers.
 */
async function checkUserOtpRateLimit(
  userId: string,
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const fiveMinutesAgo = new Date(Date.now() - OTP_WINDOW_MS);

  const recentCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(verificationOtps)
    .where(and(eq(verificationOtps.userId, userId), gt(verificationOtps.createdAt, fiveMinutesAgo)))
    .then((rows) => Number(rows[0]?.count ?? 0));

  if (recentCount >= MAX_OTP_PER_USER) {
    return { allowed: false, retryAfterSeconds: 300 };
  }
  return { allowed: true };
}

export async function verifyIdentityAction(formData: FormData) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: 'No autorizado. Iniciá sesión para verificar tu identidad.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = VerifyIdentitySchema.parse(rawData);
    const documentNumber = parsed.documentNumber;

    // Shared rate limit per authenticated user and per document/RUC BEFORE
    // calling JSON.pe. Fail-closed if Postgres is unavailable.
    const identityLimit = await checkSharedLimitFailClosed(
      [
        { key: `kyb-identity:user:${userId}`, config: IDENTITY_RATE_LIMIT },
        {
          key: `kyb-identity:doc:${normalizeDocumentNumber(documentNumber)}`,
          config: IDENTITY_RATE_LIMIT,
        },
      ],
      'Demasiadas solicitudes de verificación de identidad. Intenta de nuevo más tarde.',
    );
    if (!identityLimit.ok) {
      logger.warn('KYB: identity verification rate limit blocked request', {
        unavailable: identityLimit.unavailable,
      });
      return { error: identityLimit.error };
    }

    const rucInfo = await getRucInfo(documentNumber);

    // Check if we got valid data
    // JSON.pe returns field 'ruc' (not 'numero')
    if (!rucInfo || !rucInfo.ruc) {
      return {
        error: `No se encontró información para el documento ${documentNumber}. Verifique que el RUC sea válido y esté activo en SUNAT.`,
      };
    }

    // Check if business is active
    if (rucInfo.estado !== 'ACTIVO' || rucInfo.condicion !== 'HABIDO') {
      return {
        error: `El RUC ${documentNumber} no está activo. Estado: ${rucInfo.estado}, Condición: ${rucInfo.condicion}`,
      };
    }

    // Detect person type from RUC prefix:
    //   "10" = Persona Natural, "20" = Persona Jurídica
    // JSON.pe doesn't return tipo_contribuyente, so we use this heuristic
    const personType: 'natural' | 'juridica' = documentNumber.startsWith('20')
      ? 'juridica'
      : 'natural';

    let representatives: unknown[] = [];

    if (personType === 'juridica') {
      // For PJ: Fetch legal representatives
      const fetchedRepresentatives = await getRucRepresentatives(documentNumber);

      if (!Array.isArray(fetchedRepresentatives) || fetchedRepresentatives.length === 0) {
        return {
          error: `No se encontraron representantes para el RUC ${documentNumber}. Verifique que el RUC sea válido.`,
        };
      }
      representatives = fetchedRepresentatives;
    }

    // SL-02: persist server-side identity evidence bound to the authenticated
    // user and the RUC. Business creation requires this record to exist and be
    // fresh before it may mark a business as `verified`.
    // Preserve any personal DNI proof already recorded for this user+RUC so a
    // repeated RUC verification does not silently drop it.
    const existingVerification = await db.query.kybIdentityVerifications.findFirst({
      where: and(
        eq(kybIdentityVerifications.userId, userId),
        sql`regexp_replace(${kybIdentityVerifications.taxId}, '[^0-9]', '', 'g') = ${normalizeDocumentNumber(rucInfo.ruc)}`,
      ),
    });
    const previousPersonalIdentity = existingVerification?.evidence?.personalIdentity ?? null;
    const previousDocumentedAuthorization =
      existingVerification?.evidence?.documentedAuthorization ?? null;

    const verifiedAt = new Date();
    const evidence = buildIdentityEvidence({
      userId,
      taxId: rucInfo.ruc,
      personType,
      rucStatus: rucInfo.estado,
      rucCondition: rucInfo.condicion,
      razonSocial: rucInfo.nombre_o_razon_social,
      address: rucInfo.direccion,
      departamento: rucInfo.departamento,
      provincia: rucInfo.provincia,
      distrito: rucInfo.distrito,
      representatives,
      personalIdentity: previousPersonalIdentity,
      documentedAuthorization: previousDocumentedAuthorization,
      verifiedAt,
    });

    await db
      .insert(kybIdentityVerifications)
      .values({
        userId,
        taxId: rucInfo.ruc,
        personType,
        rucStatus: rucInfo.estado,
        rucCondition: rucInfo.condicion,
        razonSocial: rucInfo.nombre_o_razon_social,
        evidence,
        verifiedAt,
      })
      .onConflictDoUpdate({
        target: [kybIdentityVerifications.userId, kybIdentityVerifications.taxId],
        set: {
          personType,
          rucStatus: rucInfo.estado,
          rucCondition: rucInfo.condicion,
          razonSocial: rucInfo.nombre_o_razon_social,
          evidence,
          verifiedAt,
        },
      });

    if (personType === 'juridica') {
      return {
        success: true,
        data: {
          personType,
          taxId: rucInfo.ruc,
          razonSocial: rucInfo.nombre_o_razon_social,
          address: rucInfo.direccion,
          departamento: rucInfo.departamento,
          provincia: rucInfo.provincia,
          distrito: rucInfo.distrito,
          representativesJson: JSON.stringify(representatives),
        },
      };
    }

    // For PN: Return legalRepName from razon social
    return {
      success: true,
      data: {
        personType,
        taxId: rucInfo.ruc,
        legalRepName: rucInfo.nombre_o_razon_social,
        address: rucInfo.direccion,
        departamento: rucInfo.departamento,
        provincia: rucInfo.provincia,
        distrito: rucInfo.distrito,
      },
    };
  } catch (error: unknown) {
    logger.error('KYB: identity verification failed', { error: toErrorDetail(error) });
    return { error: error instanceof Error ? error.message : 'Error al verificar el documento' };
  }
}

/**
 * SL-02.2: verify the authenticated user's PERSONAL identity (DNI) via JSON.pe
 * and match it against the RUC holder (persona natural) or the registered legal
 * representative (persona jurídica). The result is persisted in the RUC
 * identity row as a separate `personalIdentity` + `authorization` dimension.
 *
 * It does not auto-mark the business `verified`: business creation still
 * derives `verified` from all dimensions being fresh and matching.
 */
export async function verifyPersonalIdentityAction(formData: FormData) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: 'No autorizado. Iniciá sesión para verificar tu identidad.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = VerifyPersonalIdentitySchema.parse(rawData);
    const dni = normalizeDni(parsed.dni);
    const normalizedTaxId = normalizeDocumentNumber(parsed.taxId);

    const personalLimit = await checkSharedLimitFailClosed(
      [
        { key: `kyb-personal-identity:user:${userId}`, config: PERSONAL_IDENTITY_RATE_LIMIT },
        { key: `kyb-personal-identity:dni:${dni}`, config: PERSONAL_IDENTITY_RATE_LIMIT },
      ],
      'Demasiadas solicitudes de verificación de identidad personal. Intenta de nuevo más tarde.',
    );
    if (!personalLimit.ok) {
      logger.warn('KYB: personal identity verification rate limit blocked request', {
        unavailable: personalLimit.unavailable,
      });
      return { error: personalLimit.error };
    }

    // A personal DNI proof is only meaningful against an already-verified RUC
    // row for this user (the commercial-data dimension).
    const identityRow = await db.query.kybIdentityVerifications.findFirst({
      where: and(
        eq(kybIdentityVerifications.userId, userId),
        sql`regexp_replace(${kybIdentityVerifications.taxId}, '[^0-9]', '', 'g') = ${normalizedTaxId}`,
      ),
    });
    if (!identityRow) {
      return {
        error: 'Verificá primero el RUC del negocio antes de validar tu identidad personal.',
      };
    }

    const dniInfo = await getDniInfo(dni);
    const info = dniInfo as unknown as {
      success?: boolean;
      dni?: string;
      nombres?: string;
      apellidoPaterno?: string;
      apellidoMaterno?: string;
      nombreCompleto?: string;
    } | null;
    const dniName = info?.nombreCompleto?.trim() || buildPersonalFullName(info ?? {});
    if (!info || info.success === false || !dniName) {
      return {
        error: `No se encontró información para el DNI ${dni}. Verifique que el número sea válido.`,
      };
    }

    if (!nameMatchesEitherWay(parsed.fullName, dniName)) {
      return {
        error: 'El nombre ingresado no coincide con el nombre registrado en el DNI.',
      };
    }

    const personType: 'natural' | 'juridica' =
      identityRow.personType ?? (normalizedTaxId.startsWith('20') ? 'juridica' : 'natural');
    const verifiedAt = new Date();
    const personalIdentity = buildPersonalIdentityEvidence(
      { dni, nombreCompleto: dniName },
      verifiedAt,
    );
    const authorization = evaluateBusinessAuthorization({
      personType,
      razonSocial: identityRow.razonSocial,
      representatives: identityRow.evidence?.representatives,
      personalIdentity,
      documentedAuthorization: identityRow.evidence?.documentedAuthorization,
      updatedAt: verifiedAt,
    });

    const nextEvidence = {
      ...(identityRow.evidence ?? {}),
      personalIdentity,
      authorization,
    };

    await db
      .update(kybIdentityVerifications)
      .set({ evidence: nextEvidence })
      .where(eq(kybIdentityVerifications.id, identityRow.id));

    return {
      success: true,
      data: {
        personalIdentity,
        authorization,
      },
    };
  } catch (error: unknown) {
    logger.error('KYB: personal identity verification failed', {
      error: toErrorDetail(error),
    });
    return {
      error: error instanceof Error ? error.message : 'Error al verificar la identidad personal',
    };
  }
}

// =====================================================
// STEP 3: OTP REQUEST & VERIFICATION
// =====================================================

/**
 * Request OTP via WhatsApp using Twilio Verify
 * Verify handles: OTP generation, template approval, expiration, delivery.
 * We keep: rate limiting (max 3/5min per identifier, max 5/5min per user),
 * user-bound anti-fraud tracking in our DB.
 */
export async function requestOtpAction(formData: FormData) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: 'No autorizado. Iniciá sesión para solicitar el código.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = RequestOtpSchema.parse(rawData);
    const { identifier, type, countryPrefix } = parsed;

    // ── Rate limiting ──────────────────────────────────────────────
    const rateCheck = await checkOtpRateLimit(identifier);
    if (!rateCheck.allowed) {
      logger.warn('KYB: rate limit hit');
      return {
        error: `Demasiadas solicitudes. Intenta de nuevo en ${rateCheck.retryAfterSeconds} segundos.`,
      };
    }

    const userRateCheck = await checkUserOtpRateLimit(userId);
    if (!userRateCheck.allowed) {
      logger.warn('KYB: user rate limit hit');
      return {
        error: `Demasiadas solicitudes desde tu cuenta. Intenta de nuevo en ${userRateCheck.retryAfterSeconds} segundos.`,
      };
    }

    // ── Anti-fraude: número ya registrado? ─────────────────────────
    // Validamos contra los negocios que ya están creados,
    // NO contra los OTPs (ya que un OTP verificado no garantiza que se completó el registro).
    const existingBusiness = await db.query.businesses.findFirst({
      where: sql`right(regexp_replace(${businesses.whatsappNumber}, '[^0-9]', '', 'g'), 9) = ${toPhoneIdentifier(identifier)}`,
      columns: { id: true },
    });

    if (existingBusiness) {
      return {
        error: 'Este número ya está registrado en un negocio activo. Use un número diferente.',
      };
    }

    // ── Insert tracking record (for anti-fraud) ────────────────────
    // Verify handles the real OTP storage and expiration.
    // We store a placeholder row to track verified phones, bound to the user.
    const farFuture = new Date('2100-01-01T00:00:00Z');
    await db.insert(verificationOtps).values({
      identifier,
      codeHash: '',
      type,
      expiresAt: farFuture,
      userId,
    });

    // ── Enviar OTP via Twilio Verify ───────────────────────────────
    if (type === 'phone') {
      const phone = `${countryPrefix}${identifier.trim()}`;

      try {
        const result = await sendOtpViaVerify(phone);

        if (result.status === 'failed' || result.status === 'canceled') {
          logger.error('KYB: Twilio Verify failed to send OTP', { status: result.status });
          return {
            error: `No se pudo enviar el código. Verifica que el número sea válido y tenga WhatsApp activo.`,
          };
        }
      } catch (verifyError: unknown) {
        logger.error('KYB: Twilio Verify error', { error: toErrorDetail(verifyError) });
        return {
          error: `Error al enviar OTP: ${verifyError instanceof Error ? verifyError.message : 'Verifica el número e intenta nuevamente'}`,
        };
      }
    } else {
      return { error: 'Email OTP not implemented yet' };
    }

    // Fire-and-forget: analytics must never block identity verification.
    captureEvent(AnalyticsEvents.OTP_REQUESTED, { channel: 'whatsapp' }).catch(() => {});

    return { success: true, message: 'Código OTP enviado via WhatsApp' };
  } catch (error: unknown) {
    logger.error('KYB: request OTP failed', { error: toErrorDetail(error) });
    return { error: error instanceof Error ? error.message : 'Error al solicitar código OTP' };
  }
}

/**
 * Verify OTP code using Twilio Verify
 * Verify checks the code, handles expiration, and returns approved/denied.
 * On success we record the verified phone bound to the authenticated user and
 * invalidate any previous verified OTP for the same identifier (a fresh
 * verification replaces the old claim).
 */
export async function verifyOtpAction(formData: FormData) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: 'No autorizado. Iniciá sesión para verificar el código.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = VerifyOtpSchema.parse(rawData);
    const { identifier, code, countryPrefix } = parsed;

    // Shared rate limit per phone and per authenticated user BEFORE calling
    // Twilio Verify. Complements Twilio's own attempt throttling and is
    // fail-closed when Postgres is unavailable.
    const otpLimit = await checkSharedLimitFailClosed(
      [
        {
          key: `kyb-otp-verify:phone:${toPhoneIdentifier(identifier)}`,
          config: OTP_VERIFY_PHONE_RATE_LIMIT,
        },
        { key: `kyb-otp-verify:user:${userId}`, config: OTP_VERIFY_USER_RATE_LIMIT },
      ],
      'Demasiados intentos de verificación. Solicita un nuevo código o intenta más tarde.',
    );
    if (!otpLimit.ok) {
      logger.warn('KYB: OTP verification rate limit blocked request', {
        unavailable: otpLimit.unavailable,
      });
      return { error: otpLimit.error };
    }

    // Combine prefix + local number to get E.164 format for Verify
    const phone = `${countryPrefix}${identifier}`;

    // Verify the code via Twilio Verify
    const result = await checkOtpViaVerify(phone, code);

    if (!result.valid) {
      captureEvent(AnalyticsEvents.OTP_VERIFICATION_FAILED).catch(() => {});
      return { error: 'Código inválido o expirado. Solicita un nuevo código.' };
    }

    const verifiedAt = new Date();

    // A fresh verification for this identifier replaces any previous verified
    // record (so a phone cannot stay verified under a different user).
    await db
      .update(verificationOtps)
      .set({ verified: false, verifiedAt: null })
      .where(and(eq(verificationOtps.identifier, identifier), eq(verificationOtps.verified, true)));

    // Mark the most recent pending OTP record for THIS user as verified.
    const otpRecord = await db
      .select({ id: verificationOtps.id })
      .from(verificationOtps)
      .where(
        and(
          eq(verificationOtps.identifier, identifier),
          eq(verificationOtps.userId, userId),
          eq(verificationOtps.verified, false),
        ),
      )
      .orderBy(desc(verificationOtps.createdAt))
      .limit(1);

    if (otpRecord.length > 0) {
      await db
        .update(verificationOtps)
        .set({ verified: true, verifiedAt })
        .where(eq(verificationOtps.id, otpRecord[0].id));
    } else {
      // No pending request record (e.g. legacy row) — persist a verified row so
      // business creation can still prove phone ownership for this user.
      const farFuture = new Date('2100-01-01T00:00:00Z');
      await db.insert(verificationOtps).values({
        identifier,
        codeHash: '',
        type: 'phone',
        expiresAt: farFuture,
        userId,
        verified: true,
        verifiedAt,
      });
    }

    // Fire-and-forget: analytics must never block identity verification.
    captureEvent(AnalyticsEvents.OTP_VERIFIED).catch(() => {});

    return { success: true, message: 'Código verificado exitosamente' };
  } catch (error: unknown) {
    logger.error('KYB: verify OTP failed', { error: toErrorDetail(error) });
    return { error: error instanceof Error ? error.message : 'Error al verificar código' };
  }
}

// =====================================================
// STEP 4: DOCUMENTED AUTHORIZATION (SL-02.2)
// =====================================================

function resolveRowPersonType(row: {
  personType: string | null;
  taxId: string;
}): 'natural' | 'juridica' {
  if (row.personType === 'juridica') return 'juridica';
  if (row.personType === 'natural') return 'natural';
  return normalizeDocumentNumber(row.taxId).startsWith('20') ? 'juridica' : 'natural';
}

/**
 * SL-02.2: upload an authorization document (power of attorney / authorization
 * letter) for a RUC whose verified personal identity does not match the holder
 * or a registered representative. The upload only records a pending submission
 * (`documentedAuthorization.status = 'submitted'`); it NEVER authorizes the
 * business by itself. A platform admin must review and approve it separately.
 *
 * The file goes to the private `kyb-documents` bucket; only the object path is
 * stored in the evidence (bound to the verified DNI).
 */
export async function uploadAuthorizationDocumentAction(formData: FormData) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return { error: 'No autorizado. Iniciá sesión para enviar la documentación.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = UploadAuthorizationDocumentSchema.parse({ taxId: rawData.taxId });
    const normalizedTaxId = normalizeDocumentNumber(parsed.taxId);

    const uploadLimit = await checkSharedLimitFailClosed(
      [
        { key: `kyb-auth-document:user:${userId}`, config: AUTHORIZATION_DOCUMENT_RATE_LIMIT },
        {
          key: `kyb-auth-document:tax:${normalizedTaxId}`,
          config: AUTHORIZATION_DOCUMENT_RATE_LIMIT,
        },
      ],
      'Demasiados envíos de documentación. Intenta de nuevo más tarde.',
    );
    if (!uploadLimit.ok) {
      logger.warn('KYB: authorization document upload rate limit blocked request', {
        unavailable: uploadLimit.unavailable,
      });
      return { error: uploadLimit.error };
    }

    const identityRow = await db.query.kybIdentityVerifications.findFirst({
      where: and(
        eq(kybIdentityVerifications.userId, userId),
        sql`regexp_replace(${kybIdentityVerifications.taxId}, '[^0-9]', '', 'g') = ${normalizedTaxId}`,
      ),
    });
    if (!identityRow) {
      return { error: 'Verificá primero el RUC del negocio antes de enviar documentación.' };
    }

    const storedPersonalIdentity = identityRow.evidence?.personalIdentity;
    const personType = resolveRowPersonType(identityRow);
    const currentAuthorization = evaluateBusinessAuthorization({
      personType,
      razonSocial: identityRow.razonSocial,
      representatives: identityRow.evidence?.representatives,
      personalIdentity: storedPersonalIdentity,
      documentedAuthorization: identityRow.evidence?.documentedAuthorization,
      updatedAt: new Date(),
    });

    if (currentAuthorization.status === 'unverified') {
      return {
        error: 'Validá tu identidad personal (DNI) antes de enviar documentación de autorización.',
      };
    }
    if (currentAuthorization.status !== 'documentation_required') {
      return {
        error:
          'Tu identidad ya está autorizada para este RUC; no se requiere documentación adicional.',
      };
    }

    const dni = normalizeDni(storedPersonalIdentity?.dni ?? '');
    if (!dni || storedPersonalIdentity?.status !== 'verified') {
      return {
        error: 'Validá tu identidad personal (DNI) antes de enviar documentación de autorización.',
      };
    }

    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return { error: 'Adjuntá un archivo de autorización válido.' };
    }
    if (file.size > MAX_AUTHORIZATION_DOCUMENT_BYTES) {
      return { error: 'El archivo supera el tamaño máximo permitido (5 MB).' };
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (
      !ALLOWED_AUTHORIZATION_DOCUMENT_MIME.has(file.type) ||
      !ALLOWED_AUTHORIZATION_DOCUMENT_EXTENSIONS.has(extension)
    ) {
      return { error: 'Formato no admitido. Usá PDF, PNG, JPG o WebP.' };
    }

    const objectPath = `authorizations/${userId}/${normalizedTaxId}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const adminStorage = createKybStorageClient();
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await adminStorage.storage
      .from(KYB_DOCUMENTS_BUCKET)
      .upload(objectPath, fileBuffer, {
        contentType: file.type,
        upsert: false,
      });
    if (uploadError) {
      logger.error('KYB: authorization document upload failed', {
        error: toErrorDetail(uploadError),
      });
      return { error: 'No se pudo subir la documentación. Intenta nuevamente en unos minutos.' };
    }

    const submittedAt = new Date();
    const documentedAuthorization: KybDocumentedAuthorizationEvidence = {
      status: 'submitted',
      path: objectPath,
      dni,
      submittedAt: submittedAt.toISOString(),
      reviewedAt: null,
      reviewedBy: null,
    };
    const authorization = evaluateBusinessAuthorization({
      personType,
      razonSocial: identityRow.razonSocial,
      representatives: identityRow.evidence?.representatives,
      personalIdentity: storedPersonalIdentity,
      documentedAuthorization,
      updatedAt: submittedAt,
    });
    const nextEvidence = {
      ...(identityRow.evidence ?? {}),
      documentedAuthorization,
      authorization,
    };

    try {
      await db
        .update(kybIdentityVerifications)
        .set({ evidence: nextEvidence })
        .where(eq(kybIdentityVerifications.id, identityRow.id));
    } catch (persistError: unknown) {
      // The DB row still points to the previous submission (if any); remove the
      // orphaned new object so it does not linger in the private bucket.
      try {
        await adminStorage.storage.from(KYB_DOCUMENTS_BUCKET).remove([objectPath]);
      } catch (cleanupError) {
        logger.warn('KYB: could not remove orphaned authorization document', {
          error: toErrorDetail(cleanupError),
        });
      }
      throw persistError;
    }

    // Best-effort cleanup of a previously submitted file only AFTER the new
    // evidence is persisted, so the stored path never points to a deleted file.
    const previousPath = identityRow.evidence?.documentedAuthorization?.path;
    if (previousPath && previousPath !== objectPath) {
      try {
        await adminStorage.storage.from(KYB_DOCUMENTS_BUCKET).remove([previousPath]);
      } catch (cleanupError) {
        logger.warn('KYB: could not remove previous authorization document', {
          error: toErrorDetail(cleanupError),
        });
      }
    }

    return {
      success: true,
      data: { documentedAuthorization, authorization },
    };
  } catch (error: unknown) {
    logger.error('KYB: authorization document upload failed', { error: toErrorDetail(error) });
    return {
      error:
        error instanceof Error ? error.message : 'Error al enviar la documentación de autorización',
    };
  }
}

/**
 * SL-02.2: platform-admin review of a submitted authorization document.
 * Authorization is the existing server-side allowlist `PLATFORM_ADMIN_IDS`
 * (fail-closed when empty). Approval moves the authorization dimension to
 * `representative`/`documented_power` only when the submission is still bound
 * to the current verified DNI; it never grants `verified` by itself (business
 * creation still requires fresh RUC + DNI + OTP).
 */
export async function reviewAuthorizationDocumentAction(formData: FormData) {
  try {
    const adminUserId = await getAuthenticatedUserId();
    if (!adminUserId) {
      return { error: 'No autorizado.' };
    }
    if (!env.platformAdminIds.includes(adminUserId)) {
      return { error: 'No autorizado para revisar documentación de autorización.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = ReviewAuthorizationDocumentSchema.parse({
      verificationId: rawData.verificationId,
      decision: rawData.decision,
    });

    const row = await db.query.kybIdentityVerifications.findFirst({
      where: eq(kybIdentityVerifications.id, parsed.verificationId),
    });
    if (!row) {
      return { error: 'No se encontró la verificación a revisar.' };
    }

    const pending = row.evidence?.documentedAuthorization;
    if (!pending || pending.status !== 'submitted' || !pending.path) {
      return { error: 'No hay documentación pendiente de revisión para esta verificación.' };
    }

    const storedDni = normalizeDni(row.evidence?.personalIdentity?.dni ?? '');
    if (parsed.decision === 'approved' && (!storedDni || pending.dni !== storedDni)) {
      return {
        error:
          'La identidad personal cambió desde el envío; se requiere un nuevo envío de documentación.',
      };
    }

    const reviewedAt = new Date();
    const documentedAuthorization: KybDocumentedAuthorizationEvidence = {
      ...pending,
      status: parsed.decision === 'approved' ? 'approved' : 'rejected',
      reviewedAt: reviewedAt.toISOString(),
      reviewedBy: adminUserId,
    };
    const personType = resolveRowPersonType(row);
    const authorization = evaluateBusinessAuthorization({
      personType,
      razonSocial: row.razonSocial,
      representatives: row.evidence?.representatives,
      personalIdentity: row.evidence?.personalIdentity,
      documentedAuthorization,
      updatedAt: reviewedAt,
    });
    const nextEvidence = {
      ...(row.evidence ?? {}),
      documentedAuthorization,
      authorization,
    };

    await db
      .update(kybIdentityVerifications)
      .set({ evidence: nextEvidence })
      .where(eq(kybIdentityVerifications.id, row.id));

    return {
      success: true,
      data: { documentedAuthorization, authorization },
    };
  } catch (error: unknown) {
    logger.error('KYB: authorization document review failed', { error: toErrorDetail(error) });
    return {
      error:
        error instanceof Error
          ? error.message
          : 'Error al revisar la documentación de autorización',
    };
  }
}

/**
 * SL-02.2: generate a short-lived signed URL for an authorization document so
 * a platform admin can inspect it from the review screen. The path is read
 * from the persisted evidence (never from client input), must live under
 * `authorizations/`, and the `kyb-documents` bucket stays private.
 */
export async function getAuthorizationDocumentUrlAction(formData: FormData) {
  try {
    const adminUserId = await getAuthenticatedUserId();
    if (!adminUserId) {
      return { error: 'No autorizado.' };
    }
    if (!env.platformAdminIds.includes(adminUserId)) {
      return { error: 'No autorizado para revisar documentación de autorización.' };
    }

    const rawData = Object.fromEntries(formData.entries());
    const parsed = GetAuthorizationDocumentUrlSchema.parse({
      verificationId: rawData.verificationId,
    });

    const row = await db.query.kybIdentityVerifications.findFirst({
      where: eq(kybIdentityVerifications.id, parsed.verificationId),
    });
    const documentPath = row?.evidence?.documentedAuthorization?.path;
    if (!row || !documentPath || !documentPath.startsWith('authorizations/')) {
      return { error: 'No se encontró documentación válida para esta verificación.' };
    }

    const adminStorage = createKybStorageClient();
    const { data, error } = await adminStorage.storage
      .from(KYB_DOCUMENTS_BUCKET)
      .createSignedUrl(documentPath, AUTHORIZATION_DOCUMENT_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      logger.error('KYB: authorization document signed URL failed', {
        error: toErrorDetail(error),
      });
      return { error: 'No se pudo generar el enlace del documento. Intenta nuevamente.' };
    }

    return {
      success: true,
      data: { url: data.signedUrl, expiresInSeconds: AUTHORIZATION_DOCUMENT_URL_TTL_SECONDS },
    };
  } catch (error: unknown) {
    logger.error('KYB: authorization document signed URL failed', { error: toErrorDetail(error) });
    return {
      error:
        error instanceof Error
          ? error.message
          : 'Error al generar el enlace de la documentación de autorización',
    };
  }
}
