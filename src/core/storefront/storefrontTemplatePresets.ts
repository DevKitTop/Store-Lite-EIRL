/**
 * Visual presets for storefront templates.
 *
 * A preset is a normalized layout + theme pair that a template applies on top
 * of the seller's storefront. Templates never add, remove, or disable
 * capabilities: every preset keeps the existing sections and a usable
 * product grid, and only changes ordering, visibility, and supported visual
 * configuration.
 *
 * Templates are implemented one at a time. An id without a preset resolves to
 * `undefined`, so the storefront falls back to the seller's saved design. The
 * `default` template intentionally has no preset: selecting it restores the
 * seller's own theme and layout.
 */

import {
  createDefaultStorefrontLayout,
  normalizeStorefrontLayout,
  type ProductGridConfig,
  type StorefrontLayout,
  type StorefrontSectionType,
} from './storefrontLayout';
import type { StorefrontTemplateId } from './storefrontTemplateCatalog';
import { normalizeStorefrontTheme, type StorefrontTheme } from './storefrontTheme';

export interface StorefrontTemplatePreset {
  /** Effective storefront layout for the template. */
  layout: StorefrontLayout;
  /** Effective storefront theme for the template. */
  theme: StorefrontTheme;
}

type PresetGrid = Pick<ProductGridConfig, 'columns' | 'gap'>;

/**
 * Builds a preset layout from the current default so future default sections
 * are inherited automatically. Only the product grid configuration changes;
 * every existing section stays visible.
 */
function buildPresetLayout(
  grid: PresetGrid,
  sectionOrder?: readonly StorefrontSectionType[],
): StorefrontLayout {
  const base = createDefaultStorefrontLayout();

  return normalizeStorefrontLayout({
    ...base,
    sections: base.sections.map((section) => {
      const configuredSection =
        section.type === 'product_grid'
          ? {
              ...section,
              config: {
                ...section.config,
                ...grid,
              },
            }
          : section;

      return sectionOrder
        ? { ...configuredSection, order: sectionOrder.indexOf(section.type) }
        : configuredSection;
    }),
  });
}

const CATALOG_PRESET: StorefrontTemplatePreset = {
  layout: buildPresetLayout({
    columns: { mobile: 1, tablet: 2, desktop: 4 },
    gap: { mobile: 'md', tablet: 'lg', desktop: 'lg' },
  }),
  theme: normalizeStorefrontTheme({
    version: 2,
    fontFamily: 'google-sans',
    light: {
      palette: {
        primary: '#7c3aed',
        secondary: '#a855f7',
        accent: '#ec4899',
      },
      background: {
        type: 'gradient',
        colors: ['#faf5ff', '#ede9fe'],
        gradientDirection: 135,
      },
    },
    dark: {
      palette: {
        primary: '#a78bfa',
        secondary: '#c084fc',
        accent: '#f472b6',
      },
      background: {
        type: 'gradient',
        colors: ['#1e1b4b', '#312e81'],
        gradientDirection: 135,
      },
    },
  }),
};

const BALANCED_PRESET: StorefrontTemplatePreset = {
  layout: buildPresetLayout(
    {
      columns: { mobile: 1, tablet: 2, desktop: 3 },
      gap: { mobile: 'md', tablet: 'lg', desktop: 'xl' },
    },
    ['featured_categories', 'hero', 'product_grid'],
  ),
  theme: normalizeStorefrontTheme({
    version: 2,
    fontFamily: 'poppins',
    light: {
      palette: {
        primary: '#16a34a',
        secondary: '#0d9488',
        accent: '#f59e0b',
      },
      background: {
        type: 'gradient',
        colors: ['#f0fdf4', '#fefce8'],
        gradientDirection: 135,
      },
    },
    dark: {
      palette: {
        primary: '#4ade80',
        secondary: '#2dd4bf',
        accent: '#fbbf24',
      },
      background: {
        type: 'gradient',
        colors: ['#052e16', '#1c1917'],
        gradientDirection: 135,
      },
    },
  }),
};

const MINIMALIST_PRESET: StorefrontTemplatePreset = {
  layout: buildPresetLayout({
    columns: { mobile: 1, tablet: 2, desktop: 4 },
    gap: { mobile: 'lg', tablet: 'lg', desktop: 'xl' },
  }),
  theme: normalizeStorefrontTheme({
    version: 2,
    fontFamily: 'inter',
    light: {
      palette: {
        primary: '#0f172a',
        secondary: '#64748b',
        accent: '#c4b5fd',
      },
      background: {
        type: 'solid',
        colors: ['#ffffff'],
      },
    },
    dark: {
      palette: {
        primary: '#e2e8f0',
        secondary: '#94a3b8',
        accent: '#c4b5fd',
      },
      background: {
        type: 'solid',
        colors: ['#0b1120'],
      },
    },
  }),
};

/**
 * Registry of implemented template presets. Ids missing here are intentionally
 * not styled yet and fall back to the seller's saved storefront.
 */
export const STOREFRONT_TEMPLATE_PRESETS: Partial<
  Record<StorefrontTemplateId, StorefrontTemplatePreset>
> = {
  catalog: CATALOG_PRESET,
  balanced: BALANCED_PRESET,
  minimalist: MINIMALIST_PRESET,
};

/**
 * Resolves a template preset by id. Unknown, malformed, or not-yet-implemented
 * ids return `undefined` so callers can fall back to the saved design.
 */
export function getStorefrontTemplatePreset(id: unknown): StorefrontTemplatePreset | undefined {
  if (typeof id !== 'string') {
    return undefined;
  }

  return STOREFRONT_TEMPLATE_PRESETS[id as StorefrontTemplateId];
}
