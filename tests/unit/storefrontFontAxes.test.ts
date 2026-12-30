import {
  storefrontFontAxesPayloadSchema,
  storefrontThemePayloadSchema,
} from '@/core/storefront/actionInputSchemas';
import { buildStorefrontThemeVars } from '@/core/storefront/buildStorefrontThemeVars';
import {
  DEFAULT_STOREFRONT_FONT_AXES,
  STOREFRONT_FONT_AXIS_DEFINITIONS,
  STOREFRONT_FONT_AXIS_KEYS,
  buildStorefrontFontAxisVars,
  buildStorefrontFontPreviewStyle,
  createDefaultStorefrontFontAxes,
  normalizeStorefrontFontAxes,
  supportsStorefrontFontAxes,
} from '@/core/storefront/storefrontFontAxes';
import { resolveStorefrontFontFamily } from '@/core/storefront/storefrontFontRegistry';
import { createDefaultStorefrontTheme } from '@/core/storefront/storefrontTheme';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CUSTOM_AXES = {
  wght: 700,
  wdth: 125,
  opsz: 24,
  slnt: -8,
  rond: 30,
  spac: 45,
};

describe('storefront font axis registry', () => {
  it('exposes the six real Google Sans Flex axes with bounded defaults', () => {
    expect(STOREFRONT_FONT_AXIS_KEYS).toEqual(['wght', 'wdth', 'opsz', 'slnt', 'rond', 'spac']);
    expect(STOREFRONT_FONT_AXIS_DEFINITIONS).toMatchObject([
      { key: 'wght', tag: 'wght', min: 1, max: 1000, step: 1, defaultValue: 400 },
      { key: 'wdth', tag: 'wdth', min: 25, max: 151, step: 1, defaultValue: 100 },
      { key: 'opsz', tag: 'opsz', min: 1, max: 144, step: 1, defaultValue: null },
      { key: 'slnt', tag: 'slnt', min: -10, max: 0, step: 1, defaultValue: 0 },
      { key: 'rond', tag: 'ROND', min: 0, max: 100, step: 1, defaultValue: 0 },
      { key: 'spac', tag: 'SPAC', min: 0, max: 100, step: 1, defaultValue: 0 },
    ]);
    expect(DEFAULT_STOREFRONT_FONT_AXES).toEqual({
      wght: 400,
      wdth: 100,
      opsz: null,
      slnt: 0,
      rond: 0,
      spac: 0,
    });
    expect(Object.isFrozen(DEFAULT_STOREFRONT_FONT_AXES)).toBe(true);
  });

  it('creates fresh default axes objects', () => {
    const first = createDefaultStorefrontFontAxes();
    const second = createDefaultStorefrontFontAxes();

    expect(first).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    expect(first).not.toBe(second);
    first.wght = 900;
    expect(second.wght).toBe(400);
    expect(DEFAULT_STOREFRONT_FONT_AXES.wght).toBe(400);
  });

  it('only treats Google Sans Flex as a full-axis family', () => {
    expect(supportsStorefrontFontAxes('google-sans')).toBe(true);
    expect(supportsStorefrontFontAxes('inter')).toBe(false);
    expect(supportsStorefrontFontAxes('roboto')).toBe(false);
    expect(supportsStorefrontFontAxes('poppins')).toBe(false);
  });
});

describe('normalizeStorefrontFontAxes', () => {
  it('fills missing or non-object input with neutral defaults', () => {
    for (const input of [undefined, null, 'axes', 42, [], true]) {
      expect(normalizeStorefrontFontAxes(input)).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    }
  });

  it('keeps valid values and a manual optical size', () => {
    expect(normalizeStorefrontFontAxes(CUSTOM_AXES)).toEqual(CUSTOM_AXES);
    expect(normalizeStorefrontFontAxes({ ...CUSTOM_AXES, opsz: null })).toEqual({
      ...CUSTOM_AXES,
      opsz: null,
    });
  });

  it('falls back per field for invalid, non-finite, out-of-range, or unknown values', () => {
    const normalized = normalizeStorefrontFontAxes({
      wght: NaN,
      wdth: 20,
      opsz: 200,
      slnt: 9,
      rond: '50',
      spac: Number.POSITIVE_INFINITY,
      unknownAxis: 999,
    });

    expect(normalized).toEqual(DEFAULT_STOREFRONT_FONT_AXES);
    expect(Object.keys(normalized).sort()).toEqual([...STOREFRONT_FONT_AXIS_KEYS].sort());
  });

  it('keeps valid fields while replacing only the invalid ones', () => {
    expect(
      normalizeStorefrontFontAxes({
        ...CUSTOM_AXES,
        wght: 1001,
        wdth: 152,
        slnt: 1,
        rond: 101,
        spac: -1,
      }),
    ).toEqual({
      ...CUSTOM_AXES,
      wght: 400,
      wdth: 100,
      slnt: 0,
      rond: 0,
      spac: 0,
    });
  });
});

describe('storefront axis CSS emission', () => {
  it('emits neutral custom properties for default Google Sans Flex axes', () => {
    expect(buildStorefrontFontAxisVars('google-sans', DEFAULT_STOREFRONT_FONT_AXES)).toEqual({
      '--storefront-font-weight': '400',
      '--storefront-font-stretch': '100%',
      '--storefront-font-style': 'normal',
      '--storefront-font-optical-sizing': 'auto',
      '--storefront-font-variation-settings': 'normal',
    });
  });

  it('uses high-level properties and keeps wght/wdth out of font-variation-settings', () => {
    const vars = buildStorefrontFontAxisVars('google-sans', CUSTOM_AXES);

    expect(vars).toEqual({
      '--storefront-font-weight': '700',
      '--storefront-font-stretch': '125%',
      '--storefront-font-style': 'oblique 8deg',
      '--storefront-font-optical-sizing': 'none',
      '--storefront-font-variation-settings': "'opsz' 24, 'ROND' 30, 'SPAC' 45",
    });
    expect(vars['--storefront-font-variation-settings']).not.toMatch(/'wght'|'wdth'/);
  });

  it('uses automatic optical sizing and omits the opsz tag when opsz is null', () => {
    const vars = buildStorefrontFontAxisVars('google-sans', {
      ...DEFAULT_STOREFRONT_FONT_AXES,
      rond: 20,
    });

    expect(vars['--storefront-font-optical-sizing']).toBe('auto');
    expect(vars['--storefront-font-variation-settings']).toBe("'ROND' 20");
    expect(buildStorefrontFontAxisVars('google-sans', {})['--storefront-font-style']).toBe(
      'normal',
    );
  });

  it('omits axis custom properties for fonts without the full axis set', () => {
    for (const fontFamily of ['inter', 'roboto', 'poppins'] as const) {
      expect(buildStorefrontFontAxisVars(fontFamily, CUSTOM_AXES)).toEqual({});

      const theme = { ...createDefaultStorefrontTheme(), fontFamily };
      const vars = buildStorefrontThemeVars(theme, 'light');
      const axisKeys = Object.keys(vars).filter(
        (key) => key.startsWith('--storefront-font-') && key !== '--storefront-font-family',
      );

      expect(axisKeys).toEqual([]);
    }
  });

  it('adds axis custom properties to the storefront theme vars for Google Sans Flex', () => {
    const theme = {
      ...createDefaultStorefrontTheme(),
      fontFamily: 'google-sans' as const,
      fontAxes: CUSTOM_AXES,
    };
    const vars = buildStorefrontThemeVars(theme, 'light');

    expect(vars['--storefront-font-weight']).toBe('700');
    expect(vars['--storefront-font-stretch']).toBe('125%');
    expect(vars['--storefront-font-style']).toBe('oblique 8deg');
    expect(vars['--storefront-font-optical-sizing']).toBe('none');
    expect(vars['--storefront-font-variation-settings']).toBe("'opsz' 24, 'ROND' 30, 'SPAC' 45");
  });

  it('builds the same inline preview style for the shared formatter', () => {
    const preview = buildStorefrontFontPreviewStyle({
      fontFamily: 'google-sans',
      fontAxes: CUSTOM_AXES,
    });

    expect(preview).toEqual({
      fontFamily: resolveStorefrontFontFamily('google-sans'),
      fontWeight: 700,
      fontStretch: '125%',
      fontStyle: 'oblique 8deg',
      fontOpticalSizing: 'none',
      fontVariationSettings: "'opsz' 24, 'ROND' 30, 'SPAC' 45",
    });

    expect(
      buildStorefrontFontPreviewStyle({ fontFamily: 'poppins', fontAxes: CUSTOM_AXES }),
    ).toEqual({ fontFamily: resolveStorefrontFontFamily('poppins') });
    expect(buildStorefrontFontPreviewStyle({ fontFamily: 'inter', fontAxes: CUSTOM_AXES })).toEqual(
      { fontFamily: resolveStorefrontFontFamily('inter') },
    );
  });

  it('keeps the public storefront shell consuming each emitted property', () => {
    const shellCss = readFileSync(
      'app/[slug]/(app)/components/StorefrontThemeShell.module.css',
      'utf8',
    );

    expect(shellCss).toContain('font-family: var(--storefront-font-family);');
    expect(shellCss).toContain('font-weight: var(--storefront-font-weight, 400);');
    expect(shellCss).toContain('font-stretch: var(--storefront-font-stretch, 100%);');
    expect(shellCss).toContain('font-style: var(--storefront-font-style, normal);');
    expect(shellCss).toContain('font-optical-sizing: var(--storefront-font-optical-sizing, auto);');
    expect(shellCss).toContain(
      'font-variation-settings: var(--storefront-font-variation-settings, normal);',
    );
  });
});

describe('storefront font axes payload schema', () => {
  it('accepts six bounded finite axes with an optional manual optical size', () => {
    expect(storefrontFontAxesPayloadSchema.safeParse(CUSTOM_AXES).success).toBe(true);
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, opsz: null }).success).toBe(
      true,
    );
  });

  it('rejects missing, unknown, non-finite, or out-of-range axis values', () => {
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, wght: 0 }).success).toBe(
      false,
    );
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, wdth: 152 }).success).toBe(
      false,
    );
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, opsz: 0 }).success).toBe(
      false,
    );
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, slnt: -11 }).success).toBe(
      false,
    );
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, rond: 101 }).success).toBe(
      false,
    );
    expect(storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, spac: -1 }).success).toBe(
      false,
    );
    expect(
      storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, wght: Number.NaN }).success,
    ).toBe(false);
    expect(
      storefrontFontAxesPayloadSchema.safeParse({ ...CUSTOM_AXES, unknownAxis: 1 }).success,
    ).toBe(false);
    const { wght: _wght, ...missingWght } = CUSTOM_AXES;
    expect(storefrontFontAxesPayloadSchema.safeParse(missingWght).success).toBe(false);
  });

  it('validates nested axes only when present in the theme payload', () => {
    expect(
      storefrontThemePayloadSchema.safeParse({
        version: 2,
        fontFamily: 'google-sans',
      }).success,
    ).toBe(true);
    expect(
      storefrontThemePayloadSchema.safeParse({
        version: 2,
        fontFamily: 'google-sans',
        fontAxes: CUSTOM_AXES,
      }).success,
    ).toBe(true);
    expect(
      storefrontThemePayloadSchema.safeParse({
        version: 2,
        fontFamily: 'google-sans',
        fontAxes: { ...CUSTOM_AXES, wght: 1001 },
      }).success,
    ).toBe(false);
  });
});
