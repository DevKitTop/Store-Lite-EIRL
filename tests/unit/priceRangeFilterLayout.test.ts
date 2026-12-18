import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const priceCss = readFileSync('app/(main)/home/components/PriceRangeFilter.module.css', 'utf8');
const filtersSource = readFileSync('app/(main)/home/components/ProductFiltersTopBar.tsx', 'utf8');

describe('PriceRangeFilter — responsive card layout', () => {
  it('fills its parent instead of forcing a fixed minimum width', () => {
    const container = priceCss.match(/\.container\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(container).toContain('width: 100%');
    expect(container).toContain('min-width: 0');
    expect(container).not.toContain('min-width: 280px');
  });

  it('drops its own border and surface when embedded in a filter card', () => {
    const embedded =
      priceCss.match(/\.container\[data-variant='embedded'\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    expect(embedded).toContain('border: 0');
    expect(embedded).toContain('background: transparent');
    expect(embedded).toContain('padding: 0');
  });

  it('renders the price filter as embedded inside the cards variant', () => {
    const cardsSource = filtersSource.slice(filtersSource.indexOf('function CardsFilters'));

    expect(cardsSource).toContain('variant="embedded"');
  });
});
