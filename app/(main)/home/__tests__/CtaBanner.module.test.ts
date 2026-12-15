import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const cssContent = readFileSync(join(moduleDir, '../CtaBanner.module.css'), 'utf-8');

const block = (selector: string) => {
  const start = cssContent.indexOf(`${selector} {`);
  if (start === -1) return '';
  const open = cssContent.indexOf('{', start);
  const close = cssContent.indexOf('}', open);
  return cssContent.slice(open + 1, close);
};

describe('CtaBanner.module.css — final CTA contract', () => {
  it('uses the existing tokens and v3 panel rhythm', () => {
    expect(cssContent).toContain("@import './tokens.css';");
    expect(block('.section')).toContain('padding: 40px 0 95px');
    expect(block('.wrap')).toContain('width: min(var(--max-width), calc(100% - 48px))');
  });

  it('renders a gradient panel with decorative circles', () => {
    expect(block('.panel')).toContain('background: var(--gradient-primary)');
    expect(block('.panel')).toContain('border-radius: var(--radius-l)');
    expect(cssContent).toMatch(/\.panel::before,\s*\.panel::after\s*\{[^}]*border-radius: 50%/);
  });

  it('styles the title and CTA for contrast', () => {
    expect(block('.copy h2')).toContain('color: #fff');
    expect(block('.copy p')).toContain('color: rgba(255, 255, 255, 0.79)');
    expect(block('.btn')).toContain('background: #fff');
    expect(block('.btn')).toContain('color: #39228b');
  });

  it('adds a fixed mobile CTA and reduced-motion guard', () => {
    expect(cssContent).toMatch(
      /@media \(max-width: 600px\)\s*\{[\s\S]*?\.mobileCta\s*\{[^}]*position: fixed/,
    );
    expect(cssContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?transition: none/,
    );
  });
});
