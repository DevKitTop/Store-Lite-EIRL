import {
  STOREFRONT_TEMPLATE_CATALOG,
  STOREFRONT_TEMPLATE_PREFERENCES_KEY,
  getActiveStorefrontTemplate,
  getAppliedStorefrontTemplate,
  getStorefrontTemplateById,
  getStorefrontTemplateIdFromPreferences,
  getStorefrontTemplateRecommendations,
  getTemplateRecommendationPercentage,
} from '@/core/storefront/storefrontTemplateCatalog';
import { BUSINESS_SECTORS } from '@/shared/constants/business';
import { describe, expect, it } from 'vitest';

describe('storefront template catalog', () => {
  it('exposes at least three selectable templates', () => {
    expect(STOREFRONT_TEMPLATE_CATALOG.length).toBeGreaterThanOrEqual(3);
  });

  it('describes every template for the seller-facing card', () => {
    for (const template of STOREFRONT_TEMPLATE_CATALOG) {
      expect(template.name.trim().length).toBeGreaterThan(0);
      expect(template.tagline.trim().length).toBeGreaterThan(0);
      expect(template.description.trim().length).toBeGreaterThan(0);
      expect(template.bestFor.trim().length).toBeGreaterThan(0);
      expect(template.features.length).toBeGreaterThan(0);
    }
  });

  it('exposes the original default template so sellers can return to it', () => {
    expect(getStorefrontTemplateById('default')?.name).toBe('Original');
    expect(getStorefrontTemplateById('default')?.id).toBe('default');
  });

  it('gives every template a public preview image path', () => {
    for (const template of STOREFRONT_TEMPLATE_CATALOG) {
      expect(template.previewImage).toMatch(/^\/img\/storefront-templates\/[a-z]+\.png$/);
    }
  });

  it('pairs each card with the preview image of the theme it shows', () => {
    expect(getStorefrontTemplateById('catalog')?.previewImage).toBe(
      '/img/storefront-templates/minimalist.png',
    );
    expect(getStorefrontTemplateById('minimalist')?.previewImage).toBe(
      '/img/storefront-templates/balanced.png',
    );
    expect(getStorefrontTemplateById('balanced')?.previewImage).toBe(
      '/img/storefront-templates/catalog.png',
    );
  });

  it('describes the page each selected template actually renders', () => {
    expect(getStorefrontTemplateById('catalog')?.features).toContain('Hero destacado');
    expect(getStorefrontTemplateById('balanced')?.features).toContain('Rail de filtros');
    expect(getStorefrontTemplateById('minimalist')?.features).toContain('Chips de categoría');
  });

  it('resolves a template by id and rejects malformed query values', () => {
    expect(getStorefrontTemplateById('balanced')?.name).toBe('Equilibrado');
    expect(getStorefrontTemplateById('unknown')).toBeUndefined();
    expect(getStorefrontTemplateById(['balanced'])).toBeUndefined();
    expect(getStorefrontTemplateById(undefined)).toBeUndefined();
  });

  it('reads the applied template id from persisted preferences', () => {
    expect(
      getStorefrontTemplateIdFromPreferences({
        [STOREFRONT_TEMPLATE_PREFERENCES_KEY]: 'balanced',
      }),
    ).toBe('balanced');
  });

  it('ignores missing, malformed, or unknown persisted template ids', () => {
    expect(getStorefrontTemplateIdFromPreferences(null)).toBeUndefined();
    expect(getStorefrontTemplateIdFromPreferences({})).toBeUndefined();
    expect(
      getStorefrontTemplateIdFromPreferences({ [STOREFRONT_TEMPLATE_PREFERENCES_KEY]: 'unknown' }),
    ).toBeUndefined();
    expect(
      getStorefrontTemplateIdFromPreferences({
        [STOREFRONT_TEMPLATE_PREFERENCES_KEY]: ['balanced'],
      }),
    ).toBeUndefined();
  });

  it('only treats an explicit preview id as a preview banner candidate', () => {
    expect(
      getAppliedStorefrontTemplate({ previewId: 'minimalist', persistedId: 'balanced' })?.id,
    ).toBe('minimalist');
    expect(
      getAppliedStorefrontTemplate({ previewId: undefined, persistedId: 'balanced' }),
    ).toBeUndefined();
    expect(
      getAppliedStorefrontTemplate({ previewId: null, persistedId: 'catalog' }),
    ).toBeUndefined();
    expect(
      getAppliedStorefrontTemplate({ previewId: 'unknown', persistedId: 'catalog' }),
    ).toBeUndefined();
  });

  it('prefers an explicit preview id over the persisted template', () => {
    expect(
      getActiveStorefrontTemplate({
        previewId: 'minimalist',
        persistedId: 'balanced',
        canCustomize: true,
      })?.id,
    ).toBe('minimalist');
  });

  it('falls back to the persisted template when there is no preview', () => {
    expect(getActiveStorefrontTemplate({ persistedId: 'balanced', canCustomize: true })?.id).toBe(
      'balanced',
    );
  });

  it('returns no active template for visitors without customization access', () => {
    expect(
      getActiveStorefrontTemplate({
        previewId: 'balanced',
        persistedId: 'catalog',
        canCustomize: false,
      }),
    ).toBeUndefined();
  });

  it('returns no active template when neither id is valid', () => {
    expect(
      getActiveStorefrontTemplate({ previewId: 'unknown', persistedId: null, canCustomize: true }),
    ).toBeUndefined();
  });

  it('only uses known business sectors as score keys', () => {
    for (const template of STOREFRONT_TEMPLATE_CATALOG) {
      for (const sector of Object.keys(template.sectorScores)) {
        expect(BUSINESS_SECTORS).toContain(sector);
      }
    }
  });

  it('keeps every configured score inside 0..100', () => {
    for (const template of STOREFRONT_TEMPLATE_CATALOG) {
      expect(template.defaultScore).toBeGreaterThanOrEqual(0);
      expect(template.defaultScore).toBeLessThanOrEqual(100);

      for (const score of Object.values(template.sectorScores)) {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      }
    }
  });

  it('returns one 0..100 recommendation per template', () => {
    const recommendations = getStorefrontTemplateRecommendations('Comercio');

    expect(recommendations).toHaveLength(STOREFRONT_TEMPLATE_CATALOG.length);
    for (const item of recommendations) {
      expect(item.recommendationPercentage).toBeGreaterThanOrEqual(0);
      expect(item.recommendationPercentage).toBeLessThanOrEqual(100);
    }
  });

  it('sorts recommendations by percentage descending', () => {
    const scores = getStorefrontTemplateRecommendations('Comercio').map(
      (item) => item.recommendationPercentage,
    );

    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('falls back to the template default score for a missing or unknown sector', () => {
    const template = STOREFRONT_TEMPLATE_CATALOG[0];

    expect(getTemplateRecommendationPercentage(template, null)).toBe(template.defaultScore);
    expect(getTemplateRecommendationPercentage(template, 'Sector inexistente')).toBe(
      template.defaultScore,
    );
  });

  it('uses the sector-specific score when the sector is known', () => {
    const template = STOREFRONT_TEMPLATE_CATALOG[0];
    const sector = Object.keys(template.sectorScores)[0];

    // `sector` comes from the fixture's own keys, not external input.
    expect(getTemplateRecommendationPercentage(template, sector)).toBe(
      // eslint-disable-next-line security/detect-object-injection
      template.sectorScores[sector],
    );
  });
});
