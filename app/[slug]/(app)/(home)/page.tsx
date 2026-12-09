import { getBusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import { resolvePublicBusinessSlug } from '@/core/business/publicSlug';
import { replaceSlugInPath } from '@/core/business/slug';
import { db } from '@/core/database/client';
import { businessSettings, productCategories } from '@/core/database/schema';
import { getBusinessEntitlements } from '@/core/entitlements/getBusinessEntitlements';
import {
  getActiveStorefrontTemplate,
  getStorefrontLayoutFromPreferences,
  getStorefrontTemplateById,
  getStorefrontTemplateIdFromPreferences,
  getStorefrontTemplatePreset,
  getStorefrontThemeFromPreferences,
  getStorefrontThemeTemplateId,
  hasCustomStorefrontTheme,
} from '@/core/storefront';
import {
  hasStorefrontCustomizationAccess,
  hasStorefrontEditPermission,
} from '@/core/storefront/storefrontCustomizationAccess';
import { getMemberPermissions } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { buildHomeBreadcrumbs } from '@/shared/seo/buildStorefrontBreadcrumbs';
import { buildStoreDescription, buildStoreTitle } from '@/shared/seo/buildStorefrontMeta';
import { toSafeJsonLd } from '@/shared/utils/safeJsonLd';
import { getCanonicalBusinessUrl } from '@/shared/utils/url';
import type { PublicBusiness } from '@/types/business';
import { eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import BusinessPageContent from '../BusinessPageContent';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ previewTheme?: string | string[] }>;
}

function buildBusinessJsonLd(business: PublicBusiness) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: business.name,
    description: business.seoDescription || business.description,
    url: getCanonicalBusinessUrl(business.slug),
    logo: business.logoUrl,
    image: business.coverImageUrl,
    address: {
      '@type': 'PostalAddress',
      streetAddress: business.address,
      addressLocality: business.city,
      addressCountry: business.country || 'PE',
    },
    geo:
      business.latitude && business.longitude
        ? {
            '@type': 'GeoCoordinates',
            latitude: business.latitude,
            longitude: business.longitude,
          }
        : undefined,
    telephone: business.whatsappNumber,
  };
}

function buildBusinessGeoMeta(business: PublicBusiness) {
  return {
    ...(business.geoRegion && { 'geo.region': business.geoRegion }),
    ...(business.geoPlacename && { 'geo.placename': business.geoPlacename }),
    ...(business.city && !business.geoPlacename && { 'geo.placename': business.city }),
    ...(business.latitude &&
      business.longitude && {
        'geo.position': `${business.latitude};${business.longitude}`,
        ICBM: `${business.latitude}, ${business.longitude}`,
      }),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const business = await resolvePublicBusinessSlug(slug);

  if (!business) {
    return {
      title: 'Business Not Found',
    };
  }

  const title = buildStoreTitle(business);
  const description = buildStoreDescription(business);

  const canonicalUrl = getCanonicalBusinessUrl(business.slug);

  return {
    title,
    description,
    keywords: business.seoKeywords?.join(', '),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'website',
      ...(business.logoUrl && { images: [{ url: business.logoUrl }] }),
    },
    other: buildBusinessGeoMeta(business),
  };
}

export default async function BusinessPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { previewTheme } = await searchParams;
  const business = await resolvePublicBusinessSlug(slug);

  if (!business) {
    return notFound();
  }

  if (business.slug !== slug) {
    redirect(replaceSlugInPath(`/${slug}`, slug, business.slug));
  }

  // Everything below depends only on the business id, so it runs as one wave
  // instead of one round trip after another. The session read joins the wave
  // because `auth.getUser` is already a network call for signed-in visitors.
  const [categories, settings, entitlements, trustSignal, user] = await Promise.all([
    db.query.productCategories.findMany({
      where: eq(productCategories.businessId, business.id),
      orderBy: (categories, { asc }) => [asc(categories.displayOrder)],
    }),
    db.query.businessSettings.findFirst({
      where: eq(businessSettings.businessId, business.id),
      columns: {
        preferences: true,
        themeMode: true,
      },
    }),
    getBusinessEntitlements(business.id),
    getBusinessTrustScore(business.id),
    createClient().then(async (supabase) => {
      const { data } = await supabase.auth.getUser();
      return data.user;
    }),
  ]);

  const isLoggedIn = !!user;

  // Acceso basado en dueño o equipo
  const { isOwner, permissions } = await getMemberPermissions(business.id, user?.id);

  // Consideramos staff a quien tenga acceso de gestión (Dueño o Miembro con algún permiso)
  const isStaff = isOwner || permissions.length > 0;
  const canCustomizeStorefront = hasStorefrontCustomizationAccess({
    hasEditPermission: hasStorefrontEditPermission({ isOwner, permissions }),
    canCustomizeStorefrontPlan: entitlements.canCustomizeStorefront,
  });

  // The template marker is seller-facing: the explicit preview id wins over the
  // persisted selection, and neither is rendered for public visitors. F2.3 keeps
  // the marker only; the real visual application lands in F2.5.
  const persistedTemplateId = getStorefrontTemplateIdFromPreferences(settings?.preferences);
  const activeTemplate = getActiveStorefrontTemplate({
    previewId: previewTheme,
    persistedId: persistedTemplateId,
    canCustomize: canCustomizeStorefront,
  });
  const previewTemplateLabel = activeTemplate?.name;

  // The preview is seller-only, while the persisted template is the public
  // design. The active preset wins over the saved layout, while the seller's
  // saved theme still drives the colors; both stay stored untouched so removing
  // the template can restore them later.
  const previewTemplate = canCustomizeStorefront
    ? getStorefrontTemplateById(previewTheme)
    : undefined;
  const visualTemplateId = previewTemplate?.id ?? persistedTemplateId;
  // The page keeps its own preset layout; only the visual theme is rotated.
  const layoutPreset = getStorefrontTemplatePreset(visualTemplateId);
  const themePreset = getStorefrontTemplatePreset(getStorefrontThemeTemplateId(visualTemplateId));

  const { hasPaymentGateway, chatEnabled } = entitlements;

  const jsonLd = buildBusinessJsonLd(business);
  const breadcrumbJsonLd = buildHomeBreadcrumbs(business);

  const allProducts = await db.query.products.findMany({
    where: (p, { and, eq }) => {
      const basicFilter = eq(p.businessId, business.id);
      // El staff (dueño+equipo) ve todos los productos para poder gestionarlos
      return isStaff ? basicFilter : and(basicFilter, eq(p.isAvailable, true));
    },
    orderBy: (p, { desc }) => [desc(p.updatedAt)],
    with: {
      media: {
        orderBy: (m, { asc }) => [asc(m.displayOrder)],
      },
      category: true,
    },
  });

  const savedStorefrontTheme = hasCustomStorefrontTheme(settings?.preferences)
    ? getStorefrontThemeFromPreferences(settings?.preferences)
    : undefined;
  const storefrontLayout =
    layoutPreset?.layout ?? getStorefrontLayoutFromPreferences(settings?.preferences);
  // Layout comes from the template preset, but the seller's saved theme
  // (colors/background) wins over the preset theme so every template shares
  // the same stored brand color.
  const storefrontTheme = savedStorefrontTheme ?? themePreset?.theme;

  // DS 011 customer-facing trust signal: same data source as the complaint
  // banner (getBusinessTrustScore). Returns null when ENABLE_AUTO_DEACTIVATION
  // is off, which ALSO gates the badge — mirroring the banner's gating. It is
  // part of the parallel wave above so it costs no extra round trip.

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toSafeJsonLd(jsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toSafeJsonLd(breadcrumbJsonLd) }}
        />
      )}
      <BusinessPageContent
        business={business}
        isOwner={isOwner}
        isStaff={isStaff}
        isLoggedIn={isLoggedIn}
        canCustomizeStorefront={canCustomizeStorefront}
        categories={categories.slice(0, 7)}
        products={allProducts}
        hasPaymentGateway={hasPaymentGateway}
        isPaymentConfigured={entitlements.isPaymentConfigured}
        culqiPublicKey={entitlements.culqiPublicKey}
        chatEnabled={chatEnabled}
        storefrontLayout={storefrontLayout}
        storefrontTheme={storefrontTheme}
        previewCardTheme={storefrontTheme}
        previewTemplateLabel={previewTemplateLabel}
        previewTemplateId={activeTemplate?.id}
        activeTemplateId={visualTemplateId}
        businessName={business.name}
        businessRuc={business.taxId ?? undefined}
        businessAddress={business.address ?? undefined}
        trustSignal={trustSignal}
      />
    </>
  );
}
