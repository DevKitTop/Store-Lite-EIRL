import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../PricingSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('PricingSection.module.css — v3 pricing contract', () => {
  it('imports tokens and keeps the v3 section rhythm', () => {
    expect(cssContent).toContain("@import './tokens.css';");
    expect(block('.section')).toContain('padding: 104px 0');
    expect(block('.section')).toContain('overflow: clip');
    expect(block('.container')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('centers the v3 heading and uses the brand gradient', () => {
    expect(block('.head')).toContain('text-align: center');
    expect(block('.heading')).toContain('font-family: var(--font-brand)');
    expect(block('.gradientText')).toContain('background: var(--gradient-primary)');
    expect(block('.lead')).toContain('color: var(--color-text-muted)');
  });

  it('styles the billing toggle and active gradient state', () => {
    expect(block('.toggle')).toContain('display: inline-flex');
    expect(block('.toggle')).toContain('border-radius: var(--radius-full)');
    expect(block('.toggleActive')).toContain('background: var(--gradient-primary)');
    expect(block('.toggleActive')).toContain('color: #fff');
  });

  it('lays out two plan cards and collapses at 800px', () => {
    expect(block('.plans')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.plans\s*\{[^}]*grid-template-columns: 1fr/,
    );
  });

  it('uses the v3 card, badge, price and feature styles', () => {
    expect(block('.plan')).toContain('border-radius: var(--radius-l)');
    expect(block('.featured')).toContain('border: 2px solid var(--color-primary)');
    expect(block('.planBadge')).toContain('background: var(--gradient-primary)');
    expect(block('.price strong')).toContain('font-size: 42px');
    expect(block('.planList li')).toContain('display: flex');
  });

  it('uses existing tokens and disables motion on reduced-motion devices', () => {
    [
      '--color-surface',
      '--color-text',
      '--color-text-muted',
      '--color-primary',
      '--color-border',
      '--gradient-primary',
      '--shadow-md',
      '--shadow-lg',
      '--shadow-glow',
      '--radius-m',
      '--radius-l',
      '--radius-full',
      '--font-brand',
      '--font-plain',
      '--max-width',
    ].forEach((token) => expect(cssContent).toContain(token));

    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?transition: none/,
    );
  });
});
