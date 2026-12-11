import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * T2 — `HeroSection.module.css` contract.
 *
 * Values come from the v3 template (`docs/template/store-lite-landing-v3.html`,
 * hero at lines 130-190, responsive at 311-390) but every color/shadow/radius
 * resolves to the project token set in `tokens.css`.
 */

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../HeroSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('HeroSection.module.css — token usage and v3 structure', () => {
  it('imports tokens.css', () => {
    expect(cssContent).toContain("@import './tokens.css';");
  });

  it('keeps the current background treatment: blobs plus the bottom fade', () => {
    const hero = block('.hero');
    expect(hero).toContain('position: relative');
    expect(hero).toContain('overflow-x: clip');

    expect(block('.blob')).toContain('filter: blur(70px)');
    expect(block('.blob1')).toContain('background: var(--accent-blue)');
    expect(block('.blob2')).toContain('background: var(--accent-violet)');
    expect(cssContent).toMatch(/\.hero::after\s*\{[^}]*var\(--color-bg\)/);
  });

  it('lays the hero out as the v3 two-column grid', () => {
    const grid = block('.grid');
    expect(grid).toContain('display: grid');
    expect(grid).toContain('grid-template-columns: minmax(0, 0.94fr) minmax(500px, 1.06fr)');
    expect(grid).toContain('gap: 46px');
    expect(grid).toContain('align-items: center');
  });

  it('styles the eyebrow with the accent dot', () => {
    const eyebrow = block('.eyebrow');
    expect(eyebrow).toContain('text-transform: uppercase');
    expect(eyebrow).toContain('letter-spacing: 0.12em');
    expect(block('.eyebrowDot')).toContain('border-radius: 50%');
  });

  it('renders the headline with the gradient second line', () => {
    const title = block('.title');
    expect(title).toContain('clamp(42px, 6vw, 70px)');
    expect(title).toContain('max-width: 690px');
    expect(block('.titleLine')).toContain('display: block');
    expect(block('.gradientText')).toContain('var(--gradient-brand)');
  });

  it('styles both CTAs on the v3 button metrics', () => {
    const btn = block('.btn');
    expect(btn).toContain('min-height: 52px');
    expect(btn).toContain('border-radius: var(--radius-m)');
    expect(block('.btnPrimary')).toContain('background: var(--gradient-primary)');
    expect(block('.btnSecondary')).toContain('border-color: var(--color-border)');
  });

  it('styles the value pills as rounded surface chips', () => {
    const pill = block('.pill');
    expect(pill).toContain('border-radius: var(--radius-full)');
    expect(pill).toContain('background: var(--color-surface)');
    expect(block('.pillDot')).toContain('var(--accent-emerald)');
  });

  it('builds the storefront mockup on the v3 browser card', () => {
    const browser = block('.browser');
    expect(browser).toContain('width: min(100%, 610px)');
    expect(browser).toContain('border-radius: var(--radius-l)');
    expect(browser).toContain('background: var(--color-surface)');
    expect(browser).toContain('box-shadow: var(--shadow-lg)');
    expect(browser).toContain('rotateY(-5deg) rotateX(2deg)');

    expect(block('.stage')).toContain('perspective: 1100px');
    expect(block('.address')).toContain('border-radius');
  });

  it('lays the shop hero as the v3 1.1fr/0.9fr split with the illustrated art', () => {
    const shopHero = block('.shopHero');
    expect(shopHero).toContain('grid-template-columns: 1.1fr 0.9fr');
    expect(shopHero).toContain('border-radius: var(--radius-m)');
    expect(block('.artCircle')).toContain('border-radius: 50%');
    expect(cssContent).toContain('.shapeBag');
    expect(cssContent).toContain('.shapeCup');
    expect(cssContent).toContain('.shapeShoe');
  });

  it('renders three product minis per row and both floating tags', () => {
    const row = block('.productRow');
    expect(row).toContain('grid-template-columns: repeat(3, 1fr)');
    expect(row).toContain('gap: 11px');

    expect(block('.tagOne')).toContain('left: -17px');
    expect(block('.tagOne')).toContain('bottom: 59px');
    expect(block('.tagTwo')).toContain('right: -18px');
    expect(block('.tagTwo')).toContain('top: 68px');
    expect(block('.floatingIcon')).toContain('var(--accent-violet-glow)');
  });

  it('collapses the grid at 1050px, 800px and 600px', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 1050px\)\s*\{[\s\S]*?grid-template-columns: minmax\(0, 0\.9fr\) minmax\(400px, 1\.1fr\)/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.grid\s*\{[^}]*grid-template-columns: 1fr/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.actions\s*\{[^}]*grid-template-columns: 1fr/,
    );
  });

  it('uses only existing design tokens', () => {
    [
      '--color-surface',
      '--color-text-muted',
      '--color-border',
      '--gradient-primary',
      '--gradient-brand',
      '--shadow-sm',
      '--shadow-lg',
      '--radius-m',
      '--radius-l',
      '--radius-full',
      '--max-width',
      '--font-brand',
      '--font-plain',
      '--accent-blue',
      '--accent-violet',
      '--accent-violet-glow',
      '--accent-emerald',
    ].forEach((token) => {
      expect(cssContent).toContain(token);
    });
  });
});
