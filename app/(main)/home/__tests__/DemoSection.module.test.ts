import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * T5 — `DemoSection.module.css` contract.
 *
 * Values come from the v3 template (`docs/template/store-lite-landing-v3.html`:
 * section shell 76-77, demo split 209-242, responsive 320-333 and 390-399)
 * resolved onto the project tokens from `tokens.css`.
 */

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../DemoSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('DemoSection.module.css — token usage and v3 structure', () => {
  it('imports tokens.css', () => {
    expect(cssContent).toContain("@import './tokens.css';");
  });

  it('uses the template section rhythm, container width and fade background', () => {
    const section = block('.section');
    expect(section).toContain('padding: 104px 0');
    expect(section).toContain('overflow: hidden');
    expect(section).toContain('linear-gradient(180deg, transparent 0%, var(--color-surface) 40%');

    expect(block('.container')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('splits copy and mockup as .8fr / 1.2fr with a 70px gap', () => {
    const grid = block('.grid');
    expect(grid).toContain('display: grid');
    expect(grid).toContain('grid-template-columns: 0.8fr 1.2fr');
    expect(grid).toContain('gap: 70px');
    expect(grid).toContain('align-items: center');

    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.grid\s*\{[^}]*grid-template-columns: 1fr/,
    );
  });

  it('styles the gradient eyebrow and the gradient headline span', () => {
    expect(block('.eyebrow')).toContain('display: inline-flex');
    expect(block('.dot')).toContain('background: var(--accent-violet)');

    const gradient = block('.gradientText');
    expect(gradient).toContain('background: var(--gradient-primary)');
    expect(gradient).toContain('color: transparent');

    expect(block('.heading')).toContain('font-family: var(--font-brand)');
  });

  it('styles the check list with 17px success icons', () => {
    const list = block('.checkList');
    expect(list).toContain('display: grid');
    expect(list).toContain('gap: 13px');
    expect(list).toContain('list-style: none');

    expect(block('.checkList li')).toContain('gap: 10px');
    expect(block('.checkList li')).toContain('font-size: 13px');

    const icon = block('.checkList svg');
    expect(icon).toContain('width: 17px');
    expect(icon).toContain('height: 17px');
    expect(icon).toContain('color: var(--accent-emerald)');
  });

  it('frames the demo window and its inner store on surface tokens', () => {
    const window = block('.window');
    expect(window).toContain('padding: 12px');
    expect(window).toContain('border: 1px solid var(--color-border)');
    expect(window).toContain('border-radius: 23px');
    expect(window).toContain('background: var(--color-surface)');
    expect(window).toContain('box-shadow: var(--shadow-lg)');

    const store = block('.store');
    expect(store).toContain('border: 1px solid var(--color-border)');
    expect(store).toContain('border-radius: 14px');
    expect(store).toContain('background: var(--color-bg)');
  });

  it('lays the illustrative banner over an image-like fixed gradient', () => {
    const banner = block('.banner');
    expect(banner).toContain('min-height: 210px');
    expect(banner).toContain('padding: 30px');
    expect(banner).toContain('linear-gradient(110deg, #20224e 0%, #5144a3 58%, #a477c9 100%)');

    expect(block('.bannerCopy')).toContain('max-width: 270px');
  });

  it('renders the 3-column catalog with 118px art tiles', () => {
    expect(block('.catalog')).toContain('padding: 20px');

    const products = block('.products');
    expect(products).toContain('display: grid');
    expect(products).toContain('grid-template-columns: repeat(3, 1fr)');
    expect(products).toContain('gap: 12px');

    const art = block('.art');
    expect(art).toContain('height: 118px');
    expect(art).toContain('border-radius: 10px');
  });
});
