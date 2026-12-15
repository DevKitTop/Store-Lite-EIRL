import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../TrustSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('TrustSection.module.css — v3 visual contract', () => {
  it('imports tokens and uses the template compact section rhythm', () => {
    expect(cssContent).toContain("@import './tokens.css';");
    expect(block('.section')).toContain('padding: 78px 0');
    expect(block('.container')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('centers the section head with a gradient heading', () => {
    expect(block('.center')).toContain('text-align: center');
    expect(block('.gradientText')).toContain('background: var(--gradient-primary)');
    expect(block('.gradientText')).toContain('background-clip: text');
    expect(block('.gradientText')).toContain('color: transparent');
  });

  it('lays out three trust cards with the template geometry', () => {
    expect(block('.trustRow')).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(block('.trustRow')).toContain('gap: 15px');
    expect(block('.trustCard')).toContain('display: flex');
    expect(block('.trustCard')).toContain('gap: 14px');
    expect(block('.trustCard')).toContain('padding: 23px');
    expect(block('.trustCard')).toContain('border-radius: 17px');
    expect(block('.trustCard')).toContain('background: var(--color-surface)');
    expect(block('.icon')).toContain('width: 39px');
    expect(block('.icon')).toContain('height: 39px');
    expect(block('.trustCard p')).toContain('color: var(--color-text-muted)');
  });

  it('collapses to one column at 800px and compacts at 600px', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.trustRow\s*\{[^}]*grid-template-columns: 1fr/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.trustCard\s*\{[^}]*padding: 19px/,
    );
  });

  it('disables the hover motion under reduced motion', () => {
    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?transition: none/,
    );
    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.trustCard:hover\s*\{[^}]*transform: none/,
    );
  });
});
