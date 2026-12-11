import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * T3 — `ValueStripSection.module.css` contract.
 *
 * Values come from the v3 template (`docs/template/store-lite-landing-v3.html`,
 * value strip at lines 192-199, responsive at 338 and 386-388) resolved onto the
 * project tokens from `tokens.css`.
 */

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../ValueStripSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('ValueStripSection.module.css — token usage and v3 structure', () => {
  it('imports tokens.css', () => {
    expect(cssContent).toContain("@import './tokens.css';");
  });

  it('sits flush under the hero with the template bottom padding', () => {
    expect(block('.strip')).toContain('padding: 0 0 25px');
  });

  it('lays the three items as one bordered rounded grid', () => {
    const inner = block('.inner');
    expect(inner).toContain('display: grid');
    expect(inner).toContain('grid-template-columns: repeat(3, 1fr)');
    expect(inner).toContain('border: 1px solid var(--color-border)');
    expect(inner).toContain('border-radius: 17px');
    expect(inner).toContain('background: var(--color-surface)');
    expect(inner).toContain('overflow: hidden');
  });

  it('separates the items with hairline dividers', () => {
    expect(block('.item + .item')).toContain('border-left: 1px solid var(--color-border)');
  });

  it('styles the item copy from the token palette', () => {
    const item = block('.item');
    expect(item).toContain('display: flex');
    expect(item).toContain('gap: 12px');
    expect(item).toContain('padding: 21px 16px');

    expect(block('.item svg')).toContain('color: var(--accent-violet)');
    expect(block('.item strong')).toContain('font-family: var(--font-brand)');
    expect(block('.item span')).toContain('color: var(--color-text-muted)');
  });

  it('collapses to a single column on small screens', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.item\s*\{[^}]*padding: 18px 10px/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.inner\s*\{[^}]*grid-template-columns: 1fr/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.item \+ \.item\s*\{[^}]*border-left: 0[^}]*border-top: 1px solid var\(--color-border\)/,
    );
  });
});
