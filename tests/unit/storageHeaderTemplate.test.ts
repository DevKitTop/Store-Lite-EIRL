import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const header = () =>
  readFileSync(resolve(process.cwd(), 'src/features/storage/components/StorageHeader.tsx'), 'utf8');

describe('storage header template details', () => {
  it('shows the product count without parentheses', () => {
    expect(header()).not.toContain('({productsCount} productos)');
    expect(header()).toContain('{productsCount} productos');
  });

  it('shows the real business domain with an external-link icon', () => {
    const source = header();

    expect(source).toContain('storelite.app');
    expect(source).toContain('open_in_new');
    expect(source).toContain('getBusinessPath');
  });

  it('renders the template action buttons wired without disabled placeholder', () => {
    const source = header();

    expect(source).toContain('Historial de stock');
    expect(source).toContain('Exportar');
    expect(source).not.toContain('title="Próximamente"');
  });
});
