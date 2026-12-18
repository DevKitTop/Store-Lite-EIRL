import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const heroCss = readFileSync('app/(main)/home/Hero.module.css', 'utf8');
const heroTsx = readFileSync('app/(main)/home/Hero.tsx', 'utf8');

describe('storefront hero owner menu position', () => {
  it('anchors the menu to the top-right corner by default', () => {
    const menuBlock = heroCss.match(/\.menuContainer\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(menuBlock).toContain('top: 12px');
    expect(menuBlock).toContain('right: 12px');
  });

  it('keeps the menu trigger at the hero carousel top-right instead of the viewport', () => {
    const editorBlock = heroCss.match(/\.menuContainerWithEditor\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(editorBlock).toContain('position: absolute');
    expect(editorBlock).toContain('top: 15px');
    expect(editorBlock).toContain('right: 12px');
  });
});

describe('storefront hero owner menu style', () => {
  it('uses a filled tonal icon button for the owner menu trigger', () => {
    const trigger = heroTsx.match(/<IconButton[\s\S]*?id="hero-menu-trigger"[\s\S]*?>/)?.[0] ?? '';

    expect(trigger).toContain('variant="filled-tonal"');
    expect(trigger).toContain('styles.menuButton');
  });

  it('gives the menu button an explicit circular surface', () => {
    const menuButtonBlock = heroCss.match(/\.menuButton\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(menuButtonBlock).toContain('border-radius: 50%');
    expect(menuButtonBlock).toContain('--md-sys-color-secondary-container');
  });
});

describe('storefront hero empty state CTA style', () => {
  it('gives the upload CTA a pill radius without relying on an undefined token', () => {
    const emptyStateButtonBlock = heroCss.match(/\.emptyStateButton\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(emptyStateButtonBlock).toContain('border-radius: 9999px');
    expect(emptyStateButtonBlock).not.toContain('var(--md-sys-shape-corner-full)');
  });

  it('anchors the upload CTA to the top-right corner', () => {
    const uploadContainerBlock =
      heroCss.match(/\.emptyStateUploadContainer\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(uploadContainerBlock).toContain('top: 12px');
    expect(uploadContainerBlock).toContain('right: 12px');
  });

  it('drops the upload CTA below the editor FAB when the storefront editor is available', () => {
    const uploadContainer =
      heroTsx.match(/className=\{`\$\{styles\.emptyStateUploadContainer\}[\s\S]*?`\}/)?.[0] ?? '';

    expect(uploadContainer).toContain('styles.menuContainerWithEditor');
  });
});
