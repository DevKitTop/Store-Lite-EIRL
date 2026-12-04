import { describe, expect, it } from 'vitest';

import { buildStorefrontThemeVars } from '@/core/storefront/buildStorefrontThemeVars';
import { createDefaultStorefrontTheme, getContrastRatio } from '@/core/storefront/storefrontTheme';
import { deriveStorefrontTonalContainer } from '@/core/storefront/tonalPalette';

const theme = createDefaultStorefrontTheme();

describe('storefront role tokens', () => {
  it('derives a light-scheme container toward the light surface', () => {
    const base = theme.light.palette.primary;
    const container = deriveStorefrontTonalContainer(base, 'light');

    expect(container).toMatch(/^#[0-9a-f]{6}$/i);
    expect(container).not.toBe(base);
    expect(getContrastRatio(container, '#ffffff')).toBeLessThan(getContrastRatio(base, '#ffffff'));
  });

  it('derives a dark-scheme container toward the dark surface', () => {
    const base = theme.dark.palette.primary;
    const container = deriveStorefrontTonalContainer(base, 'dark');

    expect(container).toMatch(/^#[0-9a-f]{6}$/i);
    expect(container).not.toBe(base);
    expect(getContrastRatio(container, '#000000')).toBeLessThan(getContrastRatio(base, '#000000'));
  });

  it('emits derived containers in the complete token map', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const vars = buildStorefrontThemeVars(theme, scheme);
      const palette = scheme === 'light' ? theme.light.palette : theme.dark.palette;

      expect(vars['--md-sys-color-primary-container']).toBe(
        deriveStorefrontTonalContainer(palette.primary, scheme),
      );
      expect(vars['--md-sys-color-secondary-container']).toBe(
        deriveStorefrontTonalContainer(palette.secondary, scheme),
      );
      expect(vars['--md-sys-color-tertiary-container']).toBe(
        deriveStorefrontTonalContainer(palette.accent, scheme),
      );
    }
  });

  it('provides an opaque filter surface for each color scheme', () => {
    expect(buildStorefrontThemeVars(theme, 'light')['--storefront-filter-surface']).toBe('#ffffff');
    expect(buildStorefrontThemeVars(theme, 'dark')['--storefront-filter-surface']).toBe('#0f1117');
  });

  it('keeps shared storefront surfaces mostly opaque but translucent', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const vars = buildStorefrontThemeVars(theme, scheme);
      const surfaces = [
        ['--md-sys-color-surface', vars['--md-sys-color-surface']],
        [
          '--md-sys-color-surface-container-lowest',
          vars['--md-sys-color-surface-container-lowest'],
        ],
        ['--md-sys-color-surface-variant', vars['--md-sys-color-surface-variant']],
        ['--md-sys-color-surface-container-low', vars['--md-sys-color-surface-container-low']],
        ['--md-sys-color-surface-container', vars['--md-sys-color-surface-container']],
        ['--md-sys-color-surface-container-high', vars['--md-sys-color-surface-container-high']],
        [
          '--md-sys-color-surface-container-highest',
          vars['--md-sys-color-surface-container-highest'],
        ],
      ] as const;

      for (const [token, value] of surfaces) {
        const alpha = Number(/,\s*([0-9.]+)\)$/.exec(value)?.[1]);
        expect(alpha, `${token} in ${scheme} scheme`).toBeGreaterThanOrEqual(0.86);
        expect(alpha, `${token} in ${scheme} scheme`).toBeLessThan(1);
      }
    }
  });

  it('snapshots the complete token map for each scheme', () => {
    expect(buildStorefrontThemeVars(theme, 'light')).toMatchSnapshot();
    expect(buildStorefrontThemeVars(theme, 'dark')).toMatchSnapshot();
  });
});
