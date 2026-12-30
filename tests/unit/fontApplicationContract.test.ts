import { buildStorefrontThemeVars } from '@/core/storefront/buildStorefrontThemeVars';
import { createDefaultStorefrontTheme } from '@/core/storefront/storefrontTheme';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const TYPESCALE_ROLES = [
  'display-large',
  'display-medium',
  'display-small',
  'headline-large',
  'headline-medium',
  'headline-small',
  'title-large',
  'title-medium',
  'title-small',
  'body-large',
  'body-medium',
  'body-small',
  'label-large',
  'label-medium',
  'label-small',
] as const;

const FORBIDDEN_LITERAL_FAMILIES = /\b(?:Inter|Sora|Poppins|Google Sans Text|Roboto(?!\s+Mono))\b/i;

function collectCssFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectCssFiles(fullPath));
      continue;
    }
    if (entry.name.endsWith('.css')) files.push(fullPath);
  }
  return files;
}

function collectFontFamilyValues(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return Array.from(
    withoutComments.matchAll(/(?<![\w-])font-family\s*:\s*([^;}]+)/gi),
    (match) => match[1],
  );
}

function stripCustomPropertyNames(value: string): string {
  return value.replace(/--[a-z0-9-]+/gi, ' ');
}

describe('global font application contract', () => {
  it('defines the standard MD3 font tokens and family-name aliases globally', () => {
    const themeFonts = readFileSync('src/styles/theme-fonts.css', 'utf8');

    for (const role of TYPESCALE_ROLES) {
      expect(themeFonts).toContain(`--md-sys-typescale-${role}-font:`);
      expect(themeFonts).toContain(`--md-sys-typescale-${role}-font-family-name:`);
    }
  });

  it('emits every standard MD3 font token for the storefront scope', () => {
    const theme = createDefaultStorefrontTheme();
    const vars = buildStorefrontThemeVars(theme, 'light');

    for (const role of TYPESCALE_ROLES) {
      expect(vars[`--md-sys-typescale-${role}-font`]).toBe(
        "var(--font-google-sans-flex), 'Google Sans', var(--mio-theme-text-font-family), sans-serif",
      );
    }
  });

  it('never hardcodes legacy font families in CSS font-family declarations', () => {
    const cssFiles = [...collectCssFiles('app'), ...collectCssFiles('src')];
    const offenders: string[] = [];

    for (const file of cssFiles) {
      const css = readFileSync(file, 'utf8');
      for (const value of collectFontFamilyValues(css)) {
        if (FORBIDDEN_LITERAL_FAMILIES.test(stripCustomPropertyNames(value))) {
          offenders.push(`${file}: ${value.trim()}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
