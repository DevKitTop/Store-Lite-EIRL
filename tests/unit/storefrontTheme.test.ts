import { DEFAULT_STOREFRONT_FONT_AXES } from '@/core/storefront/storefrontFontAxes';
import {
  createDefaultStorefrontTheme,
  createRandomStorefrontTheme,
  createStorefrontThemeFromPalette,
  DEFAULT_STOREFRONT_THEME,
  getStorefrontColorConfig,
  getStorefrontThemeFromPreferences,
  mergeStorefrontThemeIntoPreferences,
  normalizeStorefrontColorScheme,
  normalizeStorefrontTheme,
  STOREFRONT_THEME_PREFERENCES_KEY,
} from '@/core/storefront/storefrontTheme';
import { describe, expect, it } from 'vitest';

const CUSTOM_AXES = {
  wght: 650,
  wdth: 110,
  opsz: 28,
  slnt: -4,
  rond: 15,
  spac: 20,
};

const PALETTE = { primary: '#6366f1', secondary: '#a855f7', accent: '#ec4899' };

describe('storefront theme scheme resolution', () => {
  it('keeps dark as a valid persisted scheme', () => {
    expect(normalizeStorefrontColorScheme('dark')).toBe('dark');
  });

  it('falls back to light for invalid persisted schemes', () => {
    expect(normalizeStorefrontColorScheme(undefined)).toBe('light');
    expect(normalizeStorefrontColorScheme('system')).toBe('light');
  });

  it('selects the dark color config when the persisted business scheme is dark', () => {
    const theme = createDefaultStorefrontTheme();

    expect(getStorefrontColorConfig(theme, normalizeStorefrontColorScheme('dark'))).toEqual(
      theme.dark,
    );
  });
});

describe('storefront theme font axes normalization', () => {
  it('gives defaults and factories neutral axes without sharing nested objects', () => {
    const first = createDefaultStorefrontTheme();
    const second = createDefaultStorefrontTheme();
    const random = createRandomStorefrontTheme();
    const fromPalette = createStorefrontThemeFromPalette(PALETTE);

    expect(first.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    expect(DEFAULT_STOREFRONT_THEME.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    expect(random.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    expect(fromPalette.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    expect(first.fontAxes).not.toBe(second.fontAxes);
    expect(first.fontAxes).not.toBe(DEFAULT_STOREFRONT_THEME.fontAxes);
    expect(random.fontAxes).not.toBe(DEFAULT_STOREFRONT_FONT_AXES);

    first.fontAxes.wght = 900;
    expect(second.fontAxes.wght).toBe(400);
    expect(DEFAULT_STOREFRONT_THEME.fontAxes.wght).toBe(400);
  });

  it('migrates a v1 theme and fills neutral axes', () => {
    const migrated = normalizeStorefrontTheme({
      version: 1,
      fontFamily: 'google-sans',
      palette: PALETTE,
    });

    expect(migrated.version).toBe(2);
    expect(migrated.fontFamily).toBe('google-sans');
    expect(migrated.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
  });

  it('defaults axes for an older v2 theme that has no fontAxes field', () => {
    const normalized = normalizeStorefrontTheme({
      version: 2,
      fontFamily: 'inter',
      light: { palette: PALETTE },
      dark: { palette: PALETTE },
    });

    expect(normalized.fontFamily).toBe('inter');
    expect(normalized.fontAxes).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
  });

  it('keeps valid axes and falls back only for invalid fields, dropping unknown keys', () => {
    const normalized = normalizeStorefrontTheme({
      version: 2,
      fontFamily: 'google-sans',
      fontAxes: {
        ...CUSTOM_AXES,
        wght: '700;}',
        wdth: 10,
        slnt: 5,
        spac: Number.NaN,
        unknownAxis: 99,
      },
      light: { palette: PALETTE },
      dark: { palette: PALETTE },
    });

    expect(normalized.fontAxes).toEqual({
      wght: 400,
      wdth: 100,
      opsz: 28,
      slnt: 0,
      rond: 15,
      spac: 0,
    });
    expect(Object.keys(normalized.fontAxes).sort()).toEqual(
      ['wght', 'wdth', 'opsz', 'slnt', 'rond', 'spac'].sort(),
    );
  });

  it('keeps stored axes when the font changes away from Google Sans', () => {
    const withAxes = normalizeStorefrontTheme({
      version: 2,
      fontFamily: 'google-sans',
      fontAxes: CUSTOM_AXES,
      light: { palette: PALETTE },
      dark: { palette: PALETTE },
    });
    const switched = normalizeStorefrontTheme({ ...withAxes, fontFamily: 'poppins' });

    expect(switched.fontFamily).toBe('poppins');
    expect(switched.fontAxes).toEqual(CUSTOM_AXES);
  });

  it('round-trips axes through preferences without sharing the stored object', () => {
    const theme = normalizeStorefrontTheme({
      version: 2,
      fontFamily: 'google-sans',
      fontAxes: CUSTOM_AXES,
      light: { palette: PALETTE },
      dark: { palette: PALETTE },
    });
    const preferences = mergeStorefrontThemeIntoPreferences({}, theme);

    expect(preferences[STOREFRONT_THEME_PREFERENCES_KEY]).toBeDefined();
    const restored = getStorefrontThemeFromPreferences(preferences);
    expect(restored.fontAxes).toEqual(CUSTOM_AXES);
    expect(restored.fontAxes).not.toBe(theme.fontAxes);

    theme.fontAxes.wght = 900;
    expect(restored.fontAxes.wght).toBe(650);
  });
});
