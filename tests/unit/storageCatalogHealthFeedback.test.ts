import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const header = () =>
  readFileSync(resolve(process.cwd(), 'src/features/storage/components/StorageHeader.tsx'), 'utf8');
const banner = () =>
  readFileSync(
    resolve(process.cwd(), 'src/features/storage/components/CatalogHealthBanner.tsx'),
    'utf8',
  );
const css = () => readFileSync(resolve(process.cwd(), 'src/features/storage/storage.css'), 'utf8');

function rule(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing CSS rule: ${selector}`);
  return source.slice(start, source.indexOf('}', start));
}

describe('catalog health feedback', () => {
  it('separates product count and business domain with a dot', () => {
    expect(header()).toContain('·');
  });

  it('uses three tokenized color bands for the readiness percent', () => {
    const source = css();

    expect(source).toContain('.catalog-health.high');
    expect(source).toContain('.catalog-health.mid');
    expect(source).toContain('.catalog-health.low');
    expect(rule(source, '.catalog-health.high .catalog-progress-track i')).toContain(
      'var(--md-sys-color-tertiary)',
    );
    expect(rule(source, '.catalog-health.mid .catalog-progress-track i')).toContain(
      'var(--md-sys-color-primary)',
    );
    expect(rule(source, '.catalog-health.low .catalog-progress-track i')).toContain(
      'var(--md-sys-color-on-warning-container)',
    );
  });

  it('shows all chips including zero counts', () => {
    const source = banner();

    expect(source).not.toContain('chip.visible');
    expect(source).toContain('categorías de importación');
    expect(source).toContain('stock bajo');
    expect(source).toContain('sin ventas 30 d');
  });

  it('does not render the bulk publish button', () => {
    expect(banner()).not.toContain('Publicar');
  });
});
