import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../AllIncludedSection.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('AllIncludedSection.module.css — mobile fit', () => {
  it('imports tokens.css', () => {
    expect(cssContent).toContain("@import './tokens.css';");
  });

  it('lets row labels shrink so pill and action stay inside the card', () => {
    expect(cssContent).toMatch(/\.row b,\s*\.importRow b\s*\{[^}]*min-width: 0/);
  });

  it('tightens table spacing and stacks orders 2x2 on narrow phones', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.card\s*\{[^}]*padding: 20px/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.table\s*\{[^}]*padding: 4px 10px/,
    );
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.orders\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/,
    );
  });

  it('keeps the card background on the surface token', () => {
    expect(block('.card')).toContain('background: var(--color-surface)');
  });
});
