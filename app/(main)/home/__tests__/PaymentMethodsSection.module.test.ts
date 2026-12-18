import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../PaymentMethodsSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('PaymentMethodsSection.module.css — band alignment', () => {
  it('imports tokens.css', () => {
    expect(cssContent).toContain("@import './tokens.css';");
  });

  it('matches the surrounding canvas instead of jumping to a white surface band', () => {
    const strip = block('.strip');
    expect(strip).toContain('background: var(--color-bg)');
    expect(strip).not.toContain('background: var(--color-surface)');
  });

  it('keeps the marquee clipped inside its own viewport', () => {
    const viewport = block('.viewport');
    expect(viewport).toContain('overflow: hidden');
    expect(viewport).toContain('min-width: 0');
  });
});
