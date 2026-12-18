import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const productItemCss = readFileSync('app/(main)/home/components/ProductItem.module.css', 'utf8');
const feedCss = readFileSync('app/(main)/home/Feed.module.css', 'utf8');

describe('balanced product card theme surfaces', () => {
  it('uses storefront surface tokens for the card and image area', () => {
    const card =
      productItemCss.match(/\.card\[data-variant='balanced'\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const image =
      productItemCss.match(
        /\.card\[data-variant='balanced'\] \.imageContainer\s*\{([\s\S]*?)\}/,
      )?.[1] ?? '';

    expect(card).toContain('background: var(--md-sys-color-surface-container-lowest)');
    expect(image).toContain('var(--md-sys-color-surface-container-high)');
    expect(image).toContain('var(--md-sys-color-surface-container-low)');
    expect(card).not.toContain('#ffffff');
    expect(image).not.toContain('#f7f7f9');
    expect(image).not.toContain('#e4e5ea');
  });

  it('separates the rounded information panel from the image with a theme-aware surface', () => {
    const info =
      productItemCss.match(/\.card\[data-variant='balanced'\] \.info\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const footer = productItemCss.match(/\.balancedFooter\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(info).toContain('margin-top: 5px');
    expect(info).toContain('border-radius: 1.25rem 1.25rem 0 0');
    expect(info).toContain('background-color: var(--md-sys-color-surface-container-highest)');
    expect(footer).toContain('border-radius: 0 0 1.25rem 1.25rem');
    expect(footer).toContain('background-color: var(--md-sys-color-surface-container-highest)');
  });

  it('uses compact vertical gaps between product cards at each breakpoint', () => {
    expect(feedCss).toContain('row-gap: var(--storefront-grid-gap-desktop, 1.5rem)');
    expect(feedCss).toContain('row-gap: var(--storefront-grid-gap-tablet, 1.25rem)');
    expect(feedCss).toContain('row-gap: var(--storefront-grid-gap-mobile, 1rem)');
    expect(feedCss).not.toContain(' * 2.333');
  });

  it('gives the minimalist buy action a theme-contrast border', () => {
    const buyButton = productItemCss.match(/\.minimalBuyButton\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(buyButton).toContain('border: 1px solid var(--md-sys-color-on-primary)');
    expect(buyButton).toContain('background: var(--storefront-primary)');
  });
});
