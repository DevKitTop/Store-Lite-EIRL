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
const heroComponentPath = join(moduleDir, '../HeroSection.tsx');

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
    expect(hero).toContain('overflow-y: clip');

    expect(block('.blob')).toContain('filter: blur(70px)');
    expect(block('.blob1')).toContain('background: var(--accent-blue)');
    expect(block('.blob2')).toContain('background: var(--accent-violet)');
    expect(cssContent).toMatch(/\.hero::after\s*\{[^}]*var\(--color-bg\)/);
  });

  it('lays the hero out as the v3 two-column grid', () => {
    const grid = block('.grid');
    expect(grid).toContain('display: grid');
    expect(grid).toContain('grid-template-columns: minmax(0, 1.02fr) minmax(500px, 1fr)');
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
    expect(block('.gradientText')).toContain('var(--gradient-primary)');
  });

  it('styles both CTAs with the template metrics and the themed gradient/shimmer', () => {
    const btn = block('.btn');
    // Template `.b` metrics: 48px tall, 24px padding, 12px radius,
    // transparent border, 15px/700 weight.
    expect(btn).toContain('min-height: 48px');
    expect(btn).toContain('padding: 0 24px');
    expect(btn).toContain('border-radius: 12px');
    expect(btn).toContain('border: 1px solid transparent');
    expect(btn).toContain('font-size: 15px');
    expect(btn).toContain('font-weight: 700');
    expect(btn).toContain('text-decoration: none');
    expect(cssContent).not.toContain('.btn:hover');

    // Animated theme treatment: tokenised blue→violet gradient + GSAP shimmer
    // (the theme's own --gradient-primary), not a flat colour.
    expect(block('.btnPrimary')).toContain('background: var(--gradient-primary)');
    expect(block('.btnPrimary')).toContain('color: #ffffff');
    expect(block('.btnShimmer')).toContain('linear-gradient');
    expect(readFileSync(heroComponentPath, 'utf-8')).toContain('data-hero-shimmer');

    // `.b.g` with the landing palette instead of the template's --bd2 / --tx.
    expect(block('.btnSecondary')).toContain('border-color: var(--color-border)');
    expect(block('.btnSecondary')).toContain('color: var(--color-text)');
  });

  it('keeps the three micro-checks on one row with emerald check icons', () => {
    const microChecks = block('.microChecks');
    expect(microChecks).toContain('display: flex');
    expect(microChecks).toContain('gap: 20px');
    expect(microChecks).toContain('flex-wrap: nowrap');
    expect(block('.microCheck svg')).toContain('var(--accent-emerald)');
  });

  it('builds the layered dashboard window, mobile storefront phone, orders card and toasts', () => {
    const win = block('.win');
    expect(win).toContain('width: min(100%, 500px)');
    expect(win).toContain('border-radius: var(--radius-l)');
    expect(win).toContain('var(--shadow-lg)');
    expect(cssContent).toContain('background: var(--color-surface)');

    expect(block('.phone')).toContain('width: 214px');
    expect(block('.phone')).toContain('height: 412px');
    expect(block('.ordersCard')).toContain('width: 304px');
    expect(cssContent).toContain('width: 292px');
  });

  it('styles the MÍA STUDIO mobile storefront hero, products and Yape CTA', () => {
    const phoneHero = block('.phoneHero');
    expect(phoneHero).toContain('border-radius: var(--radius-s)');
    expect(phoneHero).toContain('color: #ffffff');

    const products = block('.phoneProducts');
    expect(products).toContain('grid-template-columns: repeat(2, 1fr)');
    expect(products).toContain('gap: 8px');

    expect(cssContent).toContain('.shapeBag');
    expect(cssContent).toContain('.shapeCup');
    expect(block('.yapeBadge')).toContain('border-radius: var(--radius-s)');
  });

  it('keeps the two-column grid and collapses cleanly at 1050px, 800px and 600px', () => {
    expect(block('.grid')).toContain('minmax(0, 1.02fr) minmax(500px, 1fr)');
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

  it('focuses on the MÍA STUDIO phone mockup on mobile (<= 600px)', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.win,\s*\.ordersCard,\s*\.toast\s*\{[^}]*display: none/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.phone\s*\{[^}]*position: relative/,
    );
  });

  it('keeps mobile copy inside the viewport at narrow widths', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.copy\s*\{[^}]*min-width: 0/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.microChecks\s*\{[^}]*flex-wrap: wrap/,
    );
  });

  it('uses only existing design tokens', () => {
    [
      '--color-surface',
      '--color-text-muted',
      '--color-border',
      '--gradient-primary',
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
