import { DEFAULT_STOREFRONT_FONT_AXES } from '@/core/storefront/storefrontFontAxes';
import { isStorefrontFontFamily } from '@/core/storefront/storefrontFontRegistry';
import {
  STOREFRONT_SECTION_ORDER,
  createDefaultStorefrontLayout,
} from '@/core/storefront/storefrontLayout';
import {
  STOREFRONT_TEMPLATE_PRESETS,
  getStorefrontTemplatePreset,
  type StorefrontTemplatePreset,
} from '@/core/storefront/storefrontTemplatePresets';
import { describe, expect, it } from 'vitest';

function implementedPresets(): [string, StorefrontTemplatePreset][] {
  return Object.entries(STOREFRONT_TEMPLATE_PRESETS).filter(
    (entry): entry is [string, StorefrontTemplatePreset] => entry[1] !== undefined,
  );
}

describe('storefront template presets', () => {
  it('implements the catalog template first', () => {
    expect(getStorefrontTemplatePreset('catalog')).toBeDefined();
  });

  it('implements the balanced template', () => {
    expect(getStorefrontTemplatePreset('balanced')).toBeDefined();
  });

  it('implements the minimalist template', () => {
    expect(getStorefrontTemplatePreset('minimalist')).toBeDefined();
  });

  it('resolves unknown or malformed ids to undefined', () => {
    expect(getStorefrontTemplatePreset(undefined)).toBeUndefined();
    expect(getStorefrontTemplatePreset(null)).toBeUndefined();
    expect(getStorefrontTemplatePreset('unknown')).toBeUndefined();
    expect(getStorefrontTemplatePreset(['catalog'])).toBeUndefined();
  });

  it('keeps every preset layout on the existing section set', () => {
    for (const [, preset] of implementedPresets()) {
      expect(preset.layout.version).toBe(1);
      expect(preset.layout.sections.map((section) => section.type).sort()).toEqual(
        [...STOREFRONT_SECTION_ORDER].sort(),
      );
    }
  });

  it('places balanced categories before the hero and product grid', () => {
    const balanced = getStorefrontTemplatePreset('balanced');

    expect(balanced?.layout.sections.map((section) => section.type)).toEqual([
      'featured_categories',
      'hero',
      'product_grid',
    ]);
  });

  it('keeps the product grid present and usable in every preset', () => {
    for (const [, preset] of implementedPresets()) {
      const grid = preset.layout.sections.find((section) => section.type === 'product_grid');

      expect(grid).toBeDefined();
      expect(grid?.visible).toBe(true);
      expect(grid && 'config' in grid ? grid.config : undefined).toBeDefined();
    }
  });

  it('keeps every existing section visible for every preset', () => {
    for (const [, preset] of implementedPresets()) {
      expect(preset.layout.sections.every((section) => section.visible)).toBe(true);
    }
  });

  it('uses a four-column desktop grid for the catalog template', () => {
    const catalog = getStorefrontTemplatePreset('catalog');
    const grid = catalog?.layout.sections.find((section) => section.type === 'product_grid');

    expect(grid && 'config' in grid ? grid.config.columns : undefined).toEqual({
      mobile: 1,
      tablet: 2,
      desktop: 4,
    });
  });

  it('uses a three-column desktop grid for the balanced template', () => {
    const balanced = getStorefrontTemplatePreset('balanced');
    const grid = balanced?.layout.sections.find((section) => section.type === 'product_grid');

    expect(grid && 'config' in grid ? grid.config.columns : undefined).toEqual({
      mobile: 1,
      tablet: 2,
      desktop: 3,
    });
  });

  it('keeps the minimalist template on a solid, decoration-free background', () => {
    const minimalist = getStorefrontTemplatePreset('minimalist');

    expect(minimalist?.theme.light.background?.type).toBe('solid');
    expect(minimalist?.theme.dark.background?.type).toBe('solid');
    expect(minimalist?.theme.light.background?.overlay).toBeUndefined();
    expect(minimalist?.theme.dark.background?.overlay).toBeUndefined();
  });

  it('does not mutate the default layout', () => {
    const catalog = getStorefrontTemplatePreset('catalog');
    const defaultLayout = createDefaultStorefrontLayout();
    const defaultGrid = defaultLayout.sections.find((section) => section.type === 'product_grid');
    const catalogGrid = catalog?.layout.sections.find((section) => section.type === 'product_grid');

    expect(
      defaultGrid && 'config' in defaultGrid ? defaultGrid.config.gap.desktop : undefined,
    ).toBe('xl');
    expect(
      catalogGrid && 'config' in catalogGrid ? catalogGrid.config.gap.desktop : undefined,
    ).toBe('lg');
  });

  it('produces a normalized v2 theme with a valid font for every preset', () => {
    for (const [, preset] of implementedPresets()) {
      expect(preset.theme.version).toBe(2);
      expect(isStorefrontFontFamily(preset.theme.fontFamily)).toBe(true);
    }
  });

  it('keeps each preset font family and normalizes default axes', () => {
    expect(getStorefrontTemplatePreset('catalog')?.theme.fontFamily).toBe('google-sans');
    expect(getStorefrontTemplatePreset('balanced')?.theme.fontFamily).toBe('poppins');
    expect(getStorefrontTemplatePreset('minimalist')?.theme.fontFamily).toBe('inter');

    for (const [, preset] of implementedPresets()) {
      expect(preset.theme.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
      expect(preset.theme.fontAxes).not.toBe(DEFAULT_STOREFRONT_FONT_AXES);
    }
  });

  it('produces valid palettes and backgrounds for every preset', () => {
    const hex = /^#[0-9a-f]{6}$/i;

    for (const [, preset] of implementedPresets()) {
      for (const scheme of [preset.theme.light, preset.theme.dark]) {
        expect(scheme.palette.primary).toMatch(hex);
        expect(scheme.palette.secondary).toMatch(hex);
        expect(scheme.palette.accent).toMatch(hex);

        if (scheme.background) {
          expect(scheme.background.colors.length).toBeGreaterThan(0);
          for (const color of scheme.background.colors) {
            expect(color).toMatch(hex);
          }
          if (scheme.background.type === 'gradient') {
            expect(scheme.background.colors.length).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });
});
