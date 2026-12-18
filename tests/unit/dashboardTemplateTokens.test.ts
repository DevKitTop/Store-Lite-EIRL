import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function readTheme(file: 'light.css' | 'dark.css'): Record<string, string> {
  const source =
    file === 'light.css'
      ? readFileSync(resolve(process.cwd(), 'src/styles/material-design/light.css'), 'utf8')
      : readFileSync(resolve(process.cwd(), 'src/styles/material-design/dark.css'), 'utf8');
  const tokens: Record<string, string> = {};
  for (const match of source.matchAll(/(--md-sys-color-[\w-]+):\s*([^;]+);/g)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

function asRgb(hex: string): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgb(${r} ${g} ${b})`;
}

describe('dashboard template tokens and base layout (T1)', () => {
  it('defines light success and info container tokens matching the template', () => {
    const tokens = readTheme('light.css');

    expect(tokens['--md-sys-color-success']).toBe(asRgb('#0F6B3A'));
    expect(tokens['--md-sys-color-success-container']).toBe(asRgb('#D4F4DF'));
    expect(tokens['--md-sys-color-on-success-container']).toBe(asRgb('#0B5A2E'));
    expect(tokens['--md-sys-color-info-container']).toBe(asRgb('#E6F1F9'));
  });

  it('defines dark success and info container tokens matching the template', () => {
    const tokens = readTheme('dark.css');

    expect(tokens['--md-sys-color-success']).toBe(asRgb('#7FD8A0'));
    expect(tokens['--md-sys-color-success-container']).toBe(asRgb('#12331F'));
    expect(tokens['--md-sys-color-on-success-container']).toBe(asRgb('#86DDA6'));
    expect(tokens['--md-sys-color-info-container']).toBe(asRgb('#19262E'));
  });

  it('aligns dashboard.module.css base layout to tokenized fonts, colors, and template radii', () => {
    const css = readFileSync(
      resolve(process.cwd(), 'app/[slug]/(app)/dashboard/dashboard.module.css'),
      'utf8',
    );

    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).toContain('var(--mio-theme-text-font-family)');
    expect(css).toContain('gap: 1rem');
    expect(css).toContain('border-radius: 24px');
    expect(css).toContain('.rowSplit');
    expect(css).toContain('.rowEqual');
    expect(css).toContain('.cardSurface');
  });
});
