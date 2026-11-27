import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const heroCss = readFileSync('app/(main)/home/Hero.module.css', 'utf8');
const editorFabCss = readFileSync(
  'app/[slug]/(app)/components/StorefrontEditor.module.css',
  'utf8',
);

describe('storefront hero owner menu position', () => {
  it('anchors the menu to the top-right corner by default', () => {
    const menuBlock = heroCss.match(/\.menuContainer\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(menuBlock).toContain('top: 12px');
    expect(menuBlock).toContain('right: 12px');
  });

  it('drops the menu below the editor FAB when the storefront editor is available', () => {
    const editorBlock = heroCss.match(/\.menuContainerWithEditor\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const fabBlock = editorFabCss.match(/\.fab\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(fabBlock).toContain('top: 24px');
    expect(fabBlock).toContain('height: 56px');
    expect(editorBlock).toContain('top: 88px');
    expect(editorBlock).toContain('right: 12px');
  });
});
