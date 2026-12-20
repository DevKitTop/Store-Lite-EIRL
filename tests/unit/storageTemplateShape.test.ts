import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function rule(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing CSS rule: ${selector}`);
  const end = source.indexOf('}', start);
  return source.slice(start, end);
}

describe('storage template shape', () => {
  it('uses the template typography and surface spacing', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/features/storage/storage.css'), 'utf8');
    const container = rule(css, '.storage-container');

    expect(container).toContain('font-family: var(--mio-theme-text-font-family)');
    expect(container).toContain('background: var(--md-sys-color-background)');
  });

  it('uses template radii for stat cards, buttons and title scale', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/features/storage/storage.css'), 'utf8');

    expect(rule(css, '.stat-card')).toContain('border-radius: 20px');
    expect(rule(css, '.btn-secondary')).toContain('border-radius: 23px');
    expect(rule(css, '.btn-primary')).toContain('border-radius: 23px');
    expect(rule(css, '.stat-icon-wrap')).toContain('border-radius: 14px');
    expect(rule(css, '.storage-title')).toContain('font-size: 2.125rem');
  });

  it('keeps stats as a sibling section, not nested inside the header', () => {
    const header = readFileSync(
      resolve(process.cwd(), 'src/features/storage/components/StorageHeader.tsx'),
      'utf8',
    );
    const openHeader = header.indexOf('<header className="storage-header">');
    const closeHeader = header.indexOf('</header>', openHeader);
    const stats = header.indexOf('<StatsHeader', openHeader);

    expect(openHeader).toBeGreaterThan(-1);
    expect(closeHeader).toBeGreaterThan(openHeader);
    expect(stats).toBeGreaterThan(closeHeader);
  });

  it('uses tokenized notification badge colors', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/features/storage/storage.css'), 'utf8');
    const badge = rule(css, '.notifications-badge');

    expect(badge).toContain('background-color: var(--md-sys-color-error)');
    expect(badge).toContain('color: var(--md-sys-color-on-error)');
  });
});
