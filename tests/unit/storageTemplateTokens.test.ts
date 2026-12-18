import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function readTheme(file: string): Record<string, string> {
  const source = readFileSync(resolve(process.cwd(), 'src/styles/material-design', file), 'utf8');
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

describe('storage template palette mapped to md-sys tokens', () => {
  it('maps the light template secondary palette', () => {
    const tokens = readTheme('light.css');

    expect(tokens['--md-sys-color-on-surface-variant']).toBe(asRgb('#565D63'));
    expect(tokens['--md-sys-color-outline-variant']).toBe(asRgb('#DDE3EA'));
    expect(tokens['--md-sys-color-outline']).toBe(asRgb('#C1C7CE'));
    expect(tokens['--md-sys-color-warning-container']).toBe(asRgb('#FFEFC2'));
    expect(tokens['--md-sys-color-on-warning-container']).toBe(asRgb('#6B4E00'));
  });

  it('keeps the light template primary palette intact', () => {
    const tokens = readTheme('light.css');

    expect(tokens['--md-sys-color-primary']).toBe(asRgb('#216487'));
    expect(tokens['--md-sys-color-surface']).toBe(asRgb('#F6FAFE'));
    expect(tokens['--md-sys-color-on-surface']).toBe(asRgb('#181C20'));
    expect(tokens['--md-sys-color-primary-container']).toBe(asRgb('#C6E7FF'));
  });

  it('maps the dark template secondary palette', () => {
    const tokens = readTheme('dark.css');

    expect(tokens['--md-sys-color-on-surface-variant']).toBe(asRgb('#A3ABB2'));
    expect(tokens['--md-sys-color-outline-variant']).toBe(asRgb('#2A3137'));
    expect(tokens['--md-sys-color-outline']).toBe(asRgb('#3E464D'));
    expect(tokens['--md-sys-color-surface-container-low']).toBe(asRgb('#161B1F'));
    expect(tokens['--md-sys-color-surface-container']).toBe(asRgb('#1C2227'));
    expect(tokens['--md-sys-color-warning-container']).toBe(asRgb('#3F3208'));
    expect(tokens['--md-sys-color-on-warning-container']).toBe(asRgb('#F5CE6B'));
    expect(tokens['--md-sys-color-error-container']).toBe(asRgb('#4A1B18'));
    expect(tokens['--md-sys-color-on-error-container']).toBe(asRgb('#FFB4AB'));
  });

  it('keeps the dark template primary palette intact', () => {
    const tokens = readTheme('dark.css');

    expect(tokens['--md-sys-color-primary']).toBe(asRgb('#92CEF5'));
    expect(tokens['--md-sys-color-on-primary']).toBe(asRgb('#00344B'));
    expect(tokens['--md-sys-color-primary-container']).toBe(asRgb('#004C6C'));
    expect(tokens['--md-sys-color-on-primary-container']).toBe(asRgb('#C6E7FF'));
    expect(tokens['--md-sys-color-surface']).toBe(asRgb('#101417'));
    expect(tokens['--md-sys-color-on-surface']).toBe(asRgb('#DFE3E7'));
    expect(tokens['--md-sys-color-error']).toBe(asRgb('#FFB4AB'));
  });
});
