import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * T4 — `BenefitsSection.module.css` contract.
 *
 * Values come from the v3 template (`docs/template/store-lite-landing-v3.html`:
 * section head 79-94, section shell 76-77, feature cards 201-207, responsive at
 * 316 and 390) resolved onto the project tokens from `tokens.css`.
 */

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../BenefitsSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('BenefitsSection.module.css — token usage and v3 structure', () => {
  it('imports tokens.css', () => {
    expect(cssContent).toContain("@import './tokens.css';");
  });

  it('uses the template section rhythm and container width on project tokens', () => {
    expect(block('.section')).toContain('padding: 104px 0');
    expect(block('.container')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('centers a 720px section head with a gradient eyebrow', () => {
    const head = block('.sectionHead');
    expect(head).toContain('max-width: 720px');
    expect(head).toContain('margin-bottom: 44px');

    expect(block('.center')).toContain('text-align: center');

    const eyebrow = block('.eyebrow');
    expect(eyebrow).toContain('display: inline-flex');
    expect(eyebrow).toContain('letter-spacing: 0.12em');
    expect(eyebrow).toContain('text-transform: uppercase');

    expect(block('.dot')).toContain('border-radius: 50%');
    expect(block('.dot')).toContain('background: var(--accent-violet)');
  });

  it('renders the gradient headline span and muted lead from the tokens', () => {
    const gradient = block('.gradientText');
    expect(gradient).toContain('background: var(--gradient-primary)');
    expect(gradient).toContain('background-clip: text');
    expect(gradient).toContain('color: transparent');

    expect(block('.heading')).toContain('font-family: var(--font-brand)');
    expect(block('.lead')).toContain('color: var(--color-text-muted)');
  });

  it('lays the four cards as a 4-column grid that collapses 2 then 1', () => {
    const grid = block('.grid');
    expect(grid).toContain('display: grid');
    expect(grid).toContain('grid-template-columns: repeat(4, 1fr)');
    expect(grid).toContain('gap: 15px');

    expect(cssContent).toMatch(
      /@media \(max-width: 1050px\)\s*\{[\s\S]*?\.grid\s*\{[^}]*grid-template-columns: repeat\(2, 1fr\)/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.grid\s*\{[^}]*grid-template-columns: 1fr/,
    );
  });

  it('styles the card as a surface tile that lifts on hover', () => {
    const card = block('.card');
    expect(card).toContain('min-height: 220px');
    expect(card).toContain('padding: 24px');
    expect(card).toContain('border: 1px solid var(--color-border)');
    expect(card).toContain('border-radius: 18px');
    expect(card).toContain('background: var(--color-surface)');

    expect(cssContent).toMatch(
      /\.card:hover\s*\{[^}]*transform: translateY\(-5px\)[^}]*box-shadow: var\(--shadow-md\)/,
    );
  });

  it('sizes the icon tile at 43px with a 21px glyph', () => {
    const icon = block('.icon');
    expect(icon).toContain('width: 43px');
    expect(icon).toContain('height: 43px');
    expect(icon).toContain('border-radius: 13px');
    expect(icon).toContain('margin-bottom: 23px');
    expect(icon).toContain('background: var(--accent-violet-glow)');

    expect(block('.icon svg')).toContain('width: 21px');
  });

  it('styles the card copy from the token palette', () => {
    expect(block('.card h3')).toContain('font-family: var(--font-brand)');
    const copy = block('.card p');
    expect(copy).toContain('color: var(--color-text-muted)');
    expect(copy).toContain('font-size: 13px');
    expect(copy).toContain('line-height: 1.65');
  });

  it('guards the hover motion for reduced-motion users', () => {
    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.card\s*\{[^}]*transition: none/,
    );
  });
});
