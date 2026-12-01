'use server';

import { env } from '@/config/env';
import { isBusinessSlugTaken } from '@/core/business/slug';
import { db } from '@/core/database/client';
import { businessSettings, businessSlugAliases, businesses } from '@/core/database/schema';
import { getBusinessEntitlements } from '@/core/entitlements';
import { FROZEN_FIELD_MESSAGE, hasLockingPayments } from '@/core/orders/paymentGuards';
import {
  type StorefrontLayout,
  type StorefrontTemplateId,
  type StorefrontTheme,
  STOREFRONT_LAYOUT_PREFERENCES_KEY,
  STOREFRONT_TEMPLATE_PREFERENCES_KEY,
  createDefaultStorefrontLayout,
  createDefaultStorefrontTheme,
  getStorefrontTemplateById,
  normalizeStorefrontLayout,
  normalizeStorefrontTheme,
} from '@/core/storefront';
import {
  businessSlugCharactersSchema,
  businessSlugLengthSchema,
  storefrontColorSchemeSchema,
  storefrontSlugSchema,
  storefrontThemePayloadSchema,
} from '@/core/storefront/actionInputSchemas';
import { canonicalizeStorefrontThemePatterns } from '@/core/storefront/patternCatalog';
import {
  STOREFRONT_CUSTOMIZATION_DENIED_MESSAGE,
  hasStorefrontCustomizationAccess,
} from '@/core/storefront/storefrontCustomizationAccess';
import { STOREFRONT_THEME_PREFERENCES_KEY } from '@/core/storefront/storefrontTheme';
import { requireAccessOnId } from '@/features/storage/actions/authz';
import { AnalyticsEvents } from '@/lib/analytics/taxonomy';
import { logger, toErrorDetail } from '@/lib/logger';
import { getPostHogClient } from '@/lib/posthogServer';
import type { ActionState } from '@/types/actions';
import { getErrorMessage } from '@/utils/errors';
import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

export interface SlugActionState extends ActionState {
  newSlug?: string;
}

export interface ToggleActionState extends ActionState {
  isActive?: boolean;
}

/**
 * Single-statement JSONB merge: `coalesce(preferences, '{}') || patch`.
 *
 * Keeps the preference keys this action does not own and removes the
 * read-modify-write race between two concurrent saves of the same store.
 * The value is bound as a parameter and cast, never interpolated.
 */
function mergePreferencesPatch(patch: Record<string, unknown>) {
  return sql`coalesce(${businessSettings.preferences}, '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb`;
}

/**
 * Storefront cache invalidation must target the tenant that actually changed,
 * so the slug is read from the business record instead of trusting the caller.
 */
async function resolveStoreSlug(storeId: string, fallbackSlug: string) {
  const business = await db.query.businesses.findFirst({
    where: eq(businesses.id, storeId),
    columns: { slug: true },
  });

  return business?.slug ?? fallbackSlug;
}

/** Fire-and-forget analytics: a slow or failing flush must never fail the save. */
function trackStorefrontCustomized(storeId: string, slug: string) {
  try {
    const posthog = getPostHogClient();
    posthog.capture({
      distinctId: storeId,
      event: AnalyticsEvents.STOREFRONT_CUSTOMIZED,
      properties: { business_id: storeId, customization_type: 'theme', slug },
    });

    posthog.flush().catch((error: unknown) => {
      logger.warn('PostHog flush failed after storefront theme update', {
        error: toErrorDetail(error),
      });
    });
  } catch (error: unknown) {
    logger.warn('PostHog capture failed after storefront theme update', {
      error: toErrorDetail(error),
    });
  }
}

export async function updateBusinessSlug(
  businessId: string,
  newSlug: string,
): Promise<SlugActionState> {
  try {
    await requireAccessOnId(businessId, 'business.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  if (entitlements.plan === 'lite') {
    return { success: false, error: 'Funcion disponible solo para planes superiores.' };
  }

  // Payment lock guard — slug is an identity field
  if (await hasLockingPayments({ businessId })) {
    return { success: false, error: FROZEN_FIELD_MESSAGE };
  }

  if (!businessSlugLengthSchema.safeParse(newSlug).success) {
    return { success: false, error: 'El slug debe tener entre 10 y 30 caracteres.' };
  }

  if (!businessSlugCharactersSchema.safeParse(newSlug).success) {
    return {
      success: false,
      error:
        'El slug no admite espacios. Solo puede contener letras minusculas, numeros y guiones.',
    };
  }

  const currentBusiness = await db.query.businesses.findFirst({
    where: eq(businesses.id, businessId),
    columns: { id: true, slug: true, ownerId: true },
  });

  if (!currentBusiness) {
    return { success: false, error: 'Negocio no encontrado.' };
  }

  if (currentBusiness.slug === newSlug) {
    return { success: true, newSlug };
  }

  if (await isBusinessSlugTaken(newSlug, { excludeBusinessId: businessId })) {
    return {
      success: false,
      error: 'Este slug ya esta¡ en uso por otro negocio o reservado por un redirect previo.',
    };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .insert(businessSlugAliases)
        .values({ businessId, slug: currentBusiness.slug })
        .onConflictDoNothing();

      await tx
        .update(businesses)
        .set({ slug: newSlug, updatedAt: new Date() })
        .where(eq(businesses.id, businessId));

      await tx
        .delete(businessSlugAliases)
        .where(
          and(
            eq(businessSlugAliases.businessId, businessId),
            eq(businessSlugAliases.slug, newSlug),
          ),
        );
    });

    revalidatePath(`/${currentBusiness.slug}`);
    revalidatePath(`/${currentBusiness.slug}/settings`);
    revalidatePath(`/${newSlug}`);
    revalidatePath(`/${newSlug}/settings`);
    revalidatePath('/', 'layout');

    const posthog = getPostHogClient();
    posthog.capture({
      distinctId: businessId,
      event: AnalyticsEvents.BUSINESS_SLUG_UPDATED,
      properties: { business_id: businessId, new_slug: newSlug },
    });
    await posthog.flush();

    return { success: true, newSlug };
  } catch (error: unknown) {
    logger.error('Error updating slug:', { error: toErrorDetail(error) });
    return { success: false, error: 'Error inesperado al actualizar el slug.' };
  }
}

export async function checkSlugAvailability(
  slug: string,
  businessId: string,
): Promise<{ success: boolean; available: boolean; error?: string }> {
  try {
    await requireAccessOnId(businessId, 'business.edit');
  } catch {
    return { success: false, available: false, error: 'No autorizado' };
  }

  if (slug.length < 10 || slug.length > 30) {
    return { success: true, available: false };
  }

  const taken = await isBusinessSlugTaken(slug, { excludeBusinessId: businessId });
  return { success: true, available: !taken };
}

export async function toggleBusinessActive(
  businessId: string,
  currentIsActive: boolean,
): Promise<ToggleActionState> {
  try {
    await requireAccessOnId(businessId, 'business.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  if (entitlements.plan === 'lite') {
    return { success: false, error: 'Funcion disponible solo para planes superiores.' };
  }

  try {
    const nextState = !currentIsActive;
    await db
      .update(businesses)
      .set({ isActive: nextState, updatedAt: new Date() })
      .where(eq(businesses.id, businessId));

    revalidatePath('/', 'layout');

    return { success: true, isActive: nextState };
  } catch (error: unknown) {
    logger.error('Error toggling business active state:', { error: toErrorDetail(error) });
    return { success: false, error: 'Error inesperado al cambiar estado del negocio.' };
  }
}

export interface SEOActionInput {
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string[] | null;
  latitude?: string | null;
  longitude?: string | null;
  geoRegion?: string | null;
  geoPlacename?: string | null;
}

export interface StorefrontLayoutActionState extends ActionState {
  layout?: StorefrontLayout;
}

export interface StorefrontThemeActionState extends ActionState {
  storefrontTheme?: StorefrontTheme;
}

export interface StorefrontTemplateActionState extends ActionState {
  templateId?: StorefrontTemplateId;
}

const INVALID_STOREFRONT_SLUG_MESSAGE = 'Slug no valido.';
const INVALID_STOREFRONT_THEME_MESSAGE = 'Datos de apariencia no validos.';
const INVALID_STOREFRONT_TEMPLATE_MESSAGE = 'Plantilla de tienda no valida.';

export async function updateBusinessSEO(
  businessId: string,
  seoData: SEOActionInput,
): Promise<ActionState> {
  try {
    await requireAccessOnId(businessId, 'seo.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  if (entitlements.plan === 'lite') {
    return { success: false, error: 'Funcion disponible solo para planes superiores.' };
  }

  try {
    await db
      .update(businesses)
      .set({
        seoTitle: seoData.seoTitle,
        seoDescription: seoData.seoDescription,
        seoKeywords: seoData.seoKeywords,
        latitude: seoData.latitude,
        longitude: seoData.longitude,
        geoRegion: seoData.geoRegion,
        geoPlacename: seoData.geoPlacename,
        updatedAt: new Date(),
      })
      .where(eq(businesses.id, businessId));

    revalidatePath('/', 'layout');
    return { success: true, message: 'Configuracion SEO actualizada correctamente.' };
  } catch (error: unknown) {
    logger.error('Error updating business SEO:', { error: toErrorDetail(error) });
    return { success: false, error: 'Error inesperado al actualizar la configuracion SEO.' };
  }
}

export async function updateStorefrontLayout(
  businessId: string,
  slug: string,
  layout: StorefrontLayout,
): Promise<StorefrontLayoutActionState> {
  try {
    await requireAccessOnId(businessId, 'storefront.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  // requireAccessOnId already resolved the identity side of this predicate.
  if (
    !hasStorefrontCustomizationAccess({
      hasEditPermission: true,
      canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
    })
  ) {
    return {
      success: false,
      error: STOREFRONT_CUSTOMIZATION_DENIED_MESSAGE,
    };
  }

  if (!storefrontSlugSchema.safeParse(slug).success) {
    return { success: false, error: INVALID_STOREFRONT_SLUG_MESSAGE };
  }

  const normalizedLayout = normalizeStorefrontLayout(layout);
  const layoutPatch = { [STOREFRONT_LAYOUT_PREFERENCES_KEY]: normalizedLayout };

  try {
    const tenantSlug = await resolveStoreSlug(businessId, slug);

    await db
      .insert(businessSettings)
      .values({
        businessId,
        contrastLevel: 'standard',
        preferences: layoutPatch,
      })
      .onConflictDoUpdate({
        target: businessSettings.businessId,
        set: {
          preferences: mergePreferencesPatch(layoutPatch),
          updatedAt: new Date(),
        },
      });

    revalidatePath(`/${tenantSlug}`, 'layout');

    return {
      success: true,
      message: 'Layout del storefront actualizado correctamente.',
      layout: normalizedLayout,
    };
  } catch (error: unknown) {
    logger.error('Error updating storefront layout:', { error: toErrorDetail(error) });
    return {
      success: false,
      error: 'Error inesperado al actualizar el layout del storefront.',
      layout: createDefaultStorefrontLayout(),
    };
  }
}

export async function updateStorefrontTheme(
  businessId: string,
  slug: string,
  storefrontTheme: StorefrontTheme,
): Promise<StorefrontThemeActionState> {
  try {
    await requireAccessOnId(businessId, 'storefront.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  // requireAccessOnId already resolved the identity side of this predicate.
  if (
    !hasStorefrontCustomizationAccess({
      hasEditPermission: true,
      canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
    })
  ) {
    return {
      success: false,
      error: STOREFRONT_CUSTOMIZATION_DENIED_MESSAGE,
    };
  }

  if (!storefrontSlugSchema.safeParse(slug).success) {
    return { success: false, error: INVALID_STOREFRONT_SLUG_MESSAGE };
  }

  if (!storefrontThemePayloadSchema.safeParse(storefrontTheme).success) {
    return { success: false, error: INVALID_STOREFRONT_THEME_MESSAGE };
  }

  // Pattern overlays are re-derived from the PatternCraft catalog first, so the
  // catalog CSS is then normalized and sanitized exactly like any other value.
  // For a known pattern id the client payload is never persisted.
  const normalizedTheme = normalizeStorefrontTheme(
    canonicalizeStorefrontThemePatterns(storefrontTheme),
  );
  const themePatch = { [STOREFRONT_THEME_PREFERENCES_KEY]: normalizedTheme };

  try {
    // Resolve the tenant before writing so a failed lookup cannot leave a
    // committed row behind a failed response.
    const tenantSlug = await resolveStoreSlug(businessId, slug);

    await db
      .insert(businessSettings)
      .values({
        businessId,
        contrastLevel: 'standard',
        preferences: themePatch,
      })
      .onConflictDoUpdate({
        target: businessSettings.businessId,
        set: {
          preferences: mergePreferencesPatch(themePatch),
          updatedAt: new Date(),
        },
      });

    revalidatePath(`/${tenantSlug}`, 'layout');

    trackStorefrontCustomized(businessId, tenantSlug);

    return {
      success: true,
      message: 'Apariencia publica actualizada correctamente.',
      storefrontTheme: normalizedTheme,
    };
  } catch (error: unknown) {
    logger.error('Error updating storefront theme:', { error: toErrorDetail(error) });
    return {
      success: false,
      error: 'Error inesperado al actualizar la apariencia publica.',
      storefrontTheme: createDefaultStorefrontTheme(),
    };
  }
}

export async function applyStorefrontTemplate(
  businessId: string,
  slug: string,
  templateId: StorefrontTemplateId,
): Promise<StorefrontTemplateActionState> {
  try {
    await requireAccessOnId(businessId, 'storefront.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  // requireAccessOnId already resolved the identity side of this predicate.
  if (
    !hasStorefrontCustomizationAccess({
      hasEditPermission: true,
      canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
    })
  ) {
    return {
      success: false,
      error: STOREFRONT_CUSTOMIZATION_DENIED_MESSAGE,
    };
  }

  if (!storefrontSlugSchema.safeParse(slug).success) {
    return { success: false, error: INVALID_STOREFRONT_SLUG_MESSAGE };
  }

  const template = getStorefrontTemplateById(templateId);
  if (!template) {
    return { success: false, error: INVALID_STOREFRONT_TEMPLATE_MESSAGE };
  }

  // Persist only the applied template id. Theme and layout keys stay untouched,
  // so the template never overwrites the seller's own customization.
  const templatePatch = { [STOREFRONT_TEMPLATE_PREFERENCES_KEY]: template.id };

  try {
    const tenantSlug = await resolveStoreSlug(businessId, slug);

    await db
      .insert(businessSettings)
      .values({
        businessId,
        contrastLevel: 'standard',
        preferences: templatePatch,
      })
      .onConflictDoUpdate({
        target: businessSettings.businessId,
        set: {
          preferences: mergePreferencesPatch(templatePatch),
          updatedAt: new Date(),
        },
      });

    revalidatePath(`/${tenantSlug}`, 'layout');

    return {
      success: true,
      message: 'Plantilla aplicada correctamente.',
      templateId: template.id,
    };
  } catch (error: unknown) {
    logger.error('Error applying storefront template:', { error: toErrorDetail(error) });
    return {
      success: false,
      error: 'Error inesperado al aplicar la plantilla.',
    };
  }
}

/**
 * The store's default scheme is a deliberate, standalone choice. Palette and
 * layout saves must never write it, so this is the only action that does.
 */
export async function updateStorefrontDefaultScheme(
  businessId: string,
  slug: string,
  defaultScheme: 'light' | 'dark',
): Promise<ActionState> {
  try {
    await requireAccessOnId(businessId, 'storefront.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  // requireAccessOnId already resolved the identity side of this predicate.
  if (
    !hasStorefrontCustomizationAccess({
      hasEditPermission: true,
      canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
    })
  ) {
    return {
      success: false,
      error: STOREFRONT_CUSTOMIZATION_DENIED_MESSAGE,
    };
  }

  if (!storefrontSlugSchema.safeParse(slug).success) {
    return { success: false, error: INVALID_STOREFRONT_SLUG_MESSAGE };
  }

  if (!storefrontColorSchemeSchema.safeParse(defaultScheme).success) {
    return { success: false, error: 'Esquema de color no valido.' };
  }

  try {
    // Resolve the tenant before writing so a failed lookup cannot leave a
    // committed row behind a failed response.
    const tenantSlug = await resolveStoreSlug(businessId, slug);

    // Upsert only the scheme column; sibling preference keys stay untouched.
    await db
      .insert(businessSettings)
      .values({ businessId, themeMode: defaultScheme })
      .onConflictDoUpdate({
        target: businessSettings.businessId,
        set: { themeMode: defaultScheme, updatedAt: new Date() },
      });

    revalidatePath(`/${tenantSlug}`, 'layout');

    return { success: true, message: 'Esquema por defecto actualizado correctamente.' };
  } catch (error: unknown) {
    logger.error('Error updating storefront default scheme:', { error: toErrorDetail(error) });
    return {
      success: false,
      error: 'Error inesperado al actualizar el esquema por defecto.',
    };
  }
}

export async function clearStorefrontTheme(businessId: string, slug: string): Promise<ActionState> {
  try {
    await requireAccessOnId(businessId, 'storefront.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  // requireAccessOnId already resolved the identity side of this predicate.
  if (
    !hasStorefrontCustomizationAccess({
      hasEditPermission: true,
      canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
    })
  ) {
    return {
      success: false,
      error: STOREFRONT_CUSTOMIZATION_DENIED_MESSAGE,
    };
  }

  if (!storefrontSlugSchema.safeParse(slug).success) {
    return { success: false, error: INVALID_STOREFRONT_SLUG_MESSAGE };
  }

  try {
    const tenantSlug = await resolveStoreSlug(businessId, slug);

    // Atomic removal of the theme key: no read-modify-write, and sibling
    // preference keys (layout, notifications) are preserved.
    const updatedRows = await db
      .update(businessSettings)
      .set({
        preferences: sql`coalesce(${businessSettings.preferences}, '{}'::jsonb) - ${STOREFRONT_THEME_PREFERENCES_KEY}::text`,
        updatedAt: new Date(),
      })
      .where(eq(businessSettings.businessId, businessId))
      .returning({ id: businessSettings.id });

    if (updatedRows.length === 0) {
      return { success: true, message: 'La apariencia publica ya usaba los colores por defecto.' };
    }

    revalidatePath(`/${tenantSlug}`, 'layout');

    return {
      success: true,
      message: 'Apariencia publica restablecida a los colores de la plataforma.',
    };
  } catch (error: unknown) {
    logger.error('Error clearing storefront theme:', { error: toErrorDetail(error) });
    return {
      success: false,
      error: 'Error inesperado al restablecer la apariencia publica.',
    };
  }
}

/**
 * The settings screen no longer receives the stored secret, so an empty input
 * means "keep it". It is only an error when there is nothing stored to keep.
 */
function isSecretKeyMissing(secretKey: string, storedSecretKey?: string | null): boolean {
  return secretKey === '' && !storedSecretKey;
}

/** Only overwrite the stored secret when a new one was actually typed. */
function culqiSettingsValues(publicKey: string, encryptedSecretKey: string | null) {
  const base = { culqiPublicKey: publicKey, updatedAt: new Date() };
  return encryptedSecretKey ? { ...base, culqiSecretKey: encryptedSecretKey } : base;
}

export async function updateCulqiCredentials(
  businessId: string,
  publicKey: string,
  secretKey: string,
): Promise<ActionState> {
  try {
    await requireAccessOnId(businessId, 'business.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  if (!entitlements.hasPaymentGateway) {
    return {
      success: false,
      error: 'La configuracion de pagos solo esta disponible en planes premium.',
    };
  }
  if (publicKey && !publicKey.startsWith('pk_')) {
    return { success: false, error: 'La llave publica debe comenzar con pk_' };
  }
  if (secretKey && !secretKey.startsWith('sk_')) {
    return { success: false, error: 'La llave secreta debe comenzar con sk_' };
  }

  // Validate keys format
  const { z } = await import('zod');
  const keySchema = z.object({
    publicKey: z.string().startsWith('pk_'),
    // Empty is allowed: it means "keep the stored secret".
    secretKey: z.string().refine((value) => value === '' || value.startsWith('sk_')),
  });

  const validation = keySchema.safeParse({ publicKey, secretKey });
  if (!validation.success) {
    return {
      success: false,
      error: 'Formato de llave Culqi inválido. Debe empezar con pk_ y sk_.',
    };
  }

  // 🔥 ENFORCE LIVE KEYS: en producción SIEMPRE se aceptan solo llaves _live.
  //     En desarrollo se puede forzar con CULQI_ENFORCE_LIVE_KEYS=true.
  if (env.enforceLiveCulqiKeys || process.env.NODE_ENV === 'production') {
    const isPublicKeyLive = publicKey.startsWith('pk_live_');
    const isSecretKeyLive = secretKey === '' || secretKey.startsWith('sk_live_');
    if (!isPublicKeyLive || !isSecretKeyLive) {
      return {
        success: false,
        error:
          'Solo se aceptan llaves de producción (pk_live_ / sk_live_). ' +
          'Encontrás las correctas en tu CulqiPanel > Desarrollo > API Keys > Producción.',
      };
    }
  }

  // 🔥 SECURITY: Encrypt the secret key before DB storage.
  //
  // An empty secret means "keep the one already stored". The settings screen no
  // longer receives that value, so requiring the seller to retype it just to
  // change the public key would only push them to paste it into the browser
  // again — which is exactly what this change removes.
  const existingSettings = await db.query.businessSettings.findFirst({
    where: eq(businessSettings.businessId, businessId),
    columns: { id: true, culqiSecretKey: true },
  });

  if (isSecretKeyMissing(secretKey, existingSettings?.culqiSecretKey)) {
    return {
      success: false,
      error: 'Configurá la secret key de Culqi para habilitar los pagos.',
    };
  }

  const { encrypt } = await import('@/utils/crypto');
  const encryptedSecretKey = secretKey ? encrypt(secretKey) : null;

  try {
    if (existingSettings) {
      await db
        .update(businessSettings)
        .set(culqiSettingsValues(publicKey, encryptedSecretKey))
        .where(eq(businessSettings.businessId, businessId));
    } else {
      await db.insert(businessSettings).values({
        businessId,
        culqiPublicKey: publicKey,
        culqiSecretKey: encryptedSecretKey as string,
      });
    }

    revalidatePath('/', 'layout');

    const posthog = getPostHogClient();
    posthog.capture({
      distinctId: businessId,
      event: AnalyticsEvents.PAYMENT_GATEWAY_CONFIGURED,
      properties: { business_id: businessId, gateway: 'culqi' },
    });
    await posthog.flush();

    return { success: true, message: 'Credenciales de Culqi actualizadas correctamente.' };
  } catch (error: unknown) {
    logger.error('Error updating Culqi credentials:', { error: toErrorDetail(error) });
    return { success: false, error: 'Error inesperado al actualizar las credenciales.' };
  }
}

export async function updateBusinessData(
  businessId: string,
  slug: string,
  data: { whatsappNumber?: string | null },
): Promise<ActionState> {
  try {
    await requireAccessOnId(businessId, 'business.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  try {
    await db
      .update(businesses)
      .set({
        whatsappNumber: data.whatsappNumber ?? null,
        updatedAt: new Date(),
      })
      .where(eq(businesses.id, businessId));

    revalidatePath(`/${slug}/settings`);
    revalidatePath('/', 'layout');
    return { success: true, message: 'WhatsApp actualizado correctamente.' };
  } catch (error: unknown) {
    logger.error('Error updating business data:', { error: toErrorDetail(error) });
    return { success: false, error: 'Error inesperado al actualizar datos del negocio.' };
  }
}

export interface SocialLinksInput {
  instagram?: string;
  facebook?: string;
  twitter?: string;
  tiktok?: string;
  youtube?: string;
}

const SOCIAL_URL_ALLOWLIST: Record<string, string[]> = {
  instagram: ['instagram.com', 'instagr.am'],
  facebook: ['facebook.com', 'fb.com', 'fb.watch'],
  twitter: ['x.com', 'twitter.com'],
  tiktok: ['tiktok.com', 'vm.tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
};

function isValidSocialUrl(platform: string, raw: string): boolean {
  let href = raw.trim();
  if (!href) return true; // empty → skip (cleaned later)

  // Add protocol if missing so URL constructor doesn't choke
  if (!/^https?:\/\//i.test(href)) href = 'https://' + href;

  try {
    const url = new URL(href);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const host = url.hostname.replace(/^www\./, '');
    const allowed = SOCIAL_URL_ALLOWLIST[platform];
    if (!allowed) return false;
    return allowed.some((d) => host === d || host.endsWith('.' + d));
  } catch {
    return false;
  }
}

function validateSocialLinks(input: SocialLinksInput): string | null {
  for (const [platform, url] of Object.entries(input)) {
    if (url && url.trim().length > 0 && !isValidSocialUrl(platform, url)) {
      const label = platform.charAt(0).toUpperCase() + platform.slice(1);
      return `El enlace de ${label} no pertenece a un dominio válido de ${label}.`;
    }
  }
  return null;
}

export async function updateSocialLinks(
  businessId: string,
  socialLinks: SocialLinksInput,
): Promise<ActionState> {
  try {
    await requireAccessOnId(businessId, 'business.edit');
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error, 'No autorizado') };
  }

  // Validar URLs contra dominios permitidos
  const validationError = validateSocialLinks(socialLinks);
  if (validationError) {
    return { success: false, error: validationError };
  }

  // Sanitizar: eliminar claves con valor vacío
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(socialLinks)) {
    if (value && value.trim().length > 0) {
      cleaned[key] = value.trim();
    }
  }

  try {
    await db
      .update(businesses)
      .set({
        socialLinks: cleaned,
        updatedAt: new Date(),
      })
      .where(eq(businesses.id, businessId));

    revalidatePath('/', 'layout');
    return { success: true, message: 'Redes sociales actualizadas correctamente.' };
  } catch (error: unknown) {
    logger.error('Error updating social links:', { error: toErrorDetail(error) });
    return { success: false, error: 'Error inesperado al actualizar las redes sociales.' };
  }
}
