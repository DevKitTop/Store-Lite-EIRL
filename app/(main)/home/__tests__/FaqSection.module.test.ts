import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../FaqSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('FaqSection.module.css — v3 visual contract', () => {
  it('imports tokens and uses the template compact section rhythm', () => {
    expect(cssContent).toContain("@import './tokens.css';");
    expect(block('.section')).toContain('padding: 78px 0');
    expect(block('.container')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('splits the heading and the accordion into the template two columns', () => {
    expect(block('.layout')).toContain('grid-template-columns: 0.72fr 1.28fr');
    expect(block('.layout')).toContain('gap: 70px');
    expect(block('.sectionHead')).toContain('margin: 0');
    expect(block('.gradientText')).toContain('background-clip: text');
  });

  it('styles the accordion items on tokens with the template geometry', () => {
    expect(block('.list')).toContain('gap: 10px');
    expect(block('.item')).toContain('border-radius: 14px');
    expect(block('.item')).toContain('background: var(--color-surface)');
    expect(block('.question')).toContain('padding: 18px 19px');
    expect(block('.question')).toContain('font-size: 13px');
    expect(block('.question')).toContain('list-style: none');
    expect(block('.question svg')).toContain('width: 17px');
    expect(block('.answer')).toContain('padding: 0 19px 18px');
    expect(block('.answer')).toContain('line-height: 1.75');
  });

  it('rotates the plus icon on the open item', () => {
    expect(cssContent).toMatch(/\.item\[open\] \.question svg\s*\{[^}]*transform: rotate\(45deg\)/);
  });

  it('exposes keyboard focus on the summary', () => {
    expect(cssContent).toContain(':focus-visible');
  });

  it('collapses to one column at 800px and compacts at 600px', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 800px\)\s*\{[\s\S]*?\.layout\s*\{[^}]*grid-template-columns: 1fr/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.question\s*\{[^}]*padding: 16px/,
    );
  });

  it('guards the icon transition with prefers-reduced-motion', () => {
    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?transition: none/,
    );
  });
});
