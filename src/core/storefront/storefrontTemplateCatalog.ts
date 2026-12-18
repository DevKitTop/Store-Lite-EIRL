/**
 * Seller-facing catalog of storefront templates.
 *
 * Phase 1 only exposes metadata and a deterministic recommendation score.
 * Templates never add, remove, or disable storefront capabilities: they only
 * describe how the existing layout/theme can be presented.
 */

export type StorefrontTemplateId = 'default' | 'catalog' | 'balanced' | 'minimalist';

/**
 * Maps a seller-facing template id to the page composition it renders.
 * Theme colors, fonts and presets keep using the original template id, so only
 * the page layout follows this permutation.
 */
export function getStorefrontPageTemplateId(
  templateId: StorefrontTemplateId | null | undefined,
): StorefrontTemplateId | null {
  if (!templateId) return null;
  switch (templateId) {
    case 'minimalist':
      return 'balanced';
    case 'balanced':
      return 'catalog';
    case 'catalog':
      return 'minimalist';
    default:
      return templateId;
  }
}

/**
 * Maps a seller-facing template id to the visual theme it applies. Page
 * composition uses `getStorefrontPageTemplateId`; this permutation only rotates
 * preset colors and fonts, leaving pages, saved preferences and catalog
 * metadata untouched.
 */
export function getStorefrontThemeTemplateId(
  templateId: StorefrontTemplateId | null | undefined,
): StorefrontTemplateId | null {
  if (!templateId) return null;
  switch (templateId) {
    case 'balanced':
      return 'minimalist';
    case 'minimalist':
      return 'catalog';
    case 'catalog':
      return 'balanced';
    default:
      return templateId;
  }
}

export type StorefrontTemplateEmphasis = 'products' | 'brand' | 'balanced';

export interface StorefrontTemplateCatalogItem {
  id: StorefrontTemplateId;
  name: string;
  /**
   * Public path to the card preview image. The seller uploads the three images
   * under `public/img/storefront-templates/` with these exact filenames.
   */
  previewImage: string;
  /** Short phrase shown under the template name. */
  tagline: string;
  /** Seller-facing explanation of what the template prioritizes. */
  description: string;
  emphasis: StorefrontTemplateEmphasis;
  features: string[];
  bestFor: string;
  /** Sector -> fit score (0..100). Keys must belong to BUSINESS_SECTORS. */
  sectorScores: Partial<Record<string, number>>;
  /** Used when the business sector is missing or not mapped. */
  defaultScore: number;
}

export interface StorefrontTemplateRecommendation extends StorefrontTemplateCatalogItem {
  recommendationPercentage: number;
}

export const STOREFRONT_TEMPLATE_EMPHASIS_LABELS: Record<StorefrontTemplateEmphasis, string> = {
  products: 'Productos',
  brand: 'Negocio',
  balanced: 'Equilibrado',
};

export const STOREFRONT_TEMPLATE_CATALOG: readonly StorefrontTemplateCatalogItem[] = [
  {
    id: 'catalog',
    name: 'Catálogo',
    previewImage: '/img/storefront-templates/minimalist.png',
    tagline: 'Hero destacado y filtros rápidos',
    description:
      'Barra de anuncios, cabecera con navegación y buscador, hero principal y filtros desplegables con orden por precio. Los productos se muestran en un grid de 4 columnas con colores vivos y fondo con degradado. Ideal si querés una portada atractiva sin perder búsqueda ni filtros.',
    emphasis: 'products',
    features: ['Barra de anuncios', 'Hero destacado', 'Filtros desplegables', 'Grid de 4 columnas'],
    bestFor: 'Negocios que quieren una portada visual fuerte con exploración ágil.',
    sectorScores: {
      Servicios: 60,
      Comercio: 85,
      Tecnología: 65,
      'Alimentos y Bebidas': 55,
      Construcción: 70,
      Manufactura: 75,
      Educación: 60,
      Salud: 60,
      Turismo: 60,
      Otro: 60,
    },
    defaultScore: 60,
  },
  {
    id: 'balanced',
    name: 'Equilibrado',
    previewImage: '/img/storefront-templates/catalog.png',
    tagline: 'Filtros a la vista y carrito cerca',
    description:
      'Rail lateral con filtros por marca, categoría, precio y ofertas, y una barra transparente con secciones, buscador, carrito y cambio de tema. El carrusel vive dentro de la grilla de 3 columnas, con 10 productos por página. Ideal si tu catálogo es amplio y se explora mucho.',
    emphasis: 'balanced',
    features: [
      'Rail de filtros',
      'Navbar con buscador y carrito',
      'Grid de 3 columnas',
      'Carrusel en la grilla',
    ],
    bestFor: 'Tiendas con muchos productos que filtran seguido sin soltar el carrito.',
    sectorScores: {
      Servicios: 55,
      Comercio: 90,
      Tecnología: 70,
      'Alimentos y Bebidas': 65,
      Construcción: 75,
      Manufactura: 80,
      Educación: 65,
      Salud: 65,
      Turismo: 60,
      Otro: 60,
    },
    defaultScore: 60,
  },
  {
    id: 'minimalist',
    name: 'Minimalista',
    previewImage: '/img/storefront-templates/balanced.png',
    tagline: 'Chips de categoría y grilla pareja',
    description:
      'Chips de categoría y tarjetas flotantes de precio, marcas y ofertas, con el carrusel en el rail lateral. La grilla de 4 columnas prioriza una lectura ordenada, con paleta viva y tipografía redondeada. Ideal si querés resaltar marca y productos por igual.',
    emphasis: 'brand',
    features: [
      'Chips de categoría',
      'Filtros en tarjetas',
      'Grid de 4 columnas',
      'Carrusel lateral',
    ],
    bestFor: 'Negocios que buscan equilibrio entre identidad de marca y exploración.',
    sectorScores: {
      Servicios: 80,
      Comercio: 70,
      Tecnología: 75,
      'Alimentos y Bebidas': 75,
      Construcción: 65,
      Manufactura: 65,
      Educación: 80,
      Salud: 80,
      Turismo: 85,
      Otro: 60,
    },
    defaultScore: 60,
  },
  {
    id: 'default',
    name: 'Original',
    previewImage: '/img/storefront-templates/default.png',
    tagline: 'El diseño clásico de tu tienda',
    description:
      'La apariencia original de tu tienda: secciones estándar, grid adaptable y los colores y la tipografía que ya configuraste. Ideal si preferís una experiencia simple y familiar.',
    emphasis: 'balanced',
    features: ['Diseño clásico', 'Tu paleta y tipografía', 'Grid adaptable'],
    bestFor: 'Negocios que quieren mantener la apariencia clásica de la tienda.',
    sectorScores: {
      Servicios: 50,
      Comercio: 50,
      Tecnología: 50,
      'Alimentos y Bebidas': 50,
      Construcción: 50,
      Manufactura: 50,
      Educación: 50,
      Salud: 50,
      Turismo: 50,
      Otro: 50,
    },
    defaultScore: 50,
  },
];

function clampPercentage(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Deterministic fit score for a template. It is a heuristic by business sector,
 * not a prediction: the same sector always yields the same percentage.
 */
export function getTemplateRecommendationPercentage(
  template: StorefrontTemplateCatalogItem,
  storeType: string | null | undefined,
): number {
  const normalizedSector = storeType?.trim();
  const sectorScore = normalizedSector ? template.sectorScores[normalizedSector] : undefined;

  return clampPercentage(sectorScore ?? template.defaultScore);
}

/**
 * Resolves a template by its stable id. Unknown or malformed values (including
 * repeated query params, which arrive as arrays) return undefined.
 */
export function getStorefrontTemplateById(id: unknown): StorefrontTemplateCatalogItem | undefined {
  if (typeof id !== 'string') {
    return undefined;
  }

  return STOREFRONT_TEMPLATE_CATALOG.find((template) => template.id === id);
}

/**
 * Preference key that stores the applied template id in
 * `business_settings.preferences`. It is a sibling of the theme and layout keys,
 * so each customization writes only its own key.
 */
export const STOREFRONT_TEMPLATE_PREFERENCES_KEY = 'storefrontTemplateId';

/**
 * Reads the applied template id from persisted preferences. Unknown or malformed
 * values are ignored so a stale key never breaks the settings screen.
 */
export function getStorefrontTemplateIdFromPreferences(
  preferences: unknown,
): StorefrontTemplateId | undefined {
  if (!preferences || typeof preferences !== 'object') {
    return undefined;
  }

  const value = (preferences as Record<string, unknown>)[STOREFRONT_TEMPLATE_PREFERENCES_KEY];
  return getStorefrontTemplateById(value)?.id;
}

/**
 * Resolves the template the storefront should mark as active. An explicit
 * preview id wins over the persisted selection, and neither is exposed without
 * customization access, so public visitors never see the placeholder marker.
 */
export function getActiveStorefrontTemplate({
  previewId,
  persistedId,
  canCustomize,
}: {
  previewId?: unknown;
  persistedId?: unknown;
  canCustomize: boolean;
}): StorefrontTemplateCatalogItem | undefined {
  if (!canCustomize) {
    return undefined;
  }

  return getStorefrontTemplateById(previewId) ?? getStorefrontTemplateById(persistedId);
}

/**
 * Returns the template behind an explicit seller preview only. A persisted
 * template is the store's applied design, not a temporary preview, so it must
 * never produce the "Aplicar template" banner when the seller opens the root
 * slug directly.
 */
export function getAppliedStorefrontTemplate({
  previewId,
}: {
  previewId?: unknown;
}): StorefrontTemplateCatalogItem | undefined {
  return getStorefrontTemplateById(previewId);
}

/**
 * Returns the catalog with each template's recommendation for the given
 * business sector, ordered from best fit to worst fit. Ties keep catalog order.
 */
export function getStorefrontTemplateRecommendations(
  storeType: string | null | undefined,
): StorefrontTemplateRecommendation[] {
  return STOREFRONT_TEMPLATE_CATALOG.map((template, catalogIndex) => ({
    template,
    catalogIndex,
    recommendationPercentage: getTemplateRecommendationPercentage(template, storeType),
  }))
    .sort(
      (a, b) =>
        b.recommendationPercentage - a.recommendationPercentage || a.catalogIndex - b.catalogIndex,
    )
    .map(({ template, recommendationPercentage }) => ({
      ...template,
      recommendationPercentage,
    }));
}
