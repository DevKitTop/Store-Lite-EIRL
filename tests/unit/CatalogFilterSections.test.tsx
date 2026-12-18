import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/(main)/home/components/PriceRangeFilter', () => ({
  PriceRangeFilter: ({ variant, compact }: { variant?: string; compact?: boolean }) =>
    React.createElement('div', {
      'data-testid': 'price-range',
      'data-variant': variant,
      'data-compact': String(Boolean(compact)),
    }),
}));
vi.mock('@/shared/components/ui/inputs/Switch', () => ({
  Switch: ({ onChange }: { onChange?: (event: unknown) => void }) =>
    React.createElement('button', {
      type: 'button',
      'data-testid': 'offers-switch',
      onClick: () => onChange?.({ target: { selected: true } }),
    }),
}));

import { CatalogFilterSections } from '@/app/[slug]/(app)/components/CatalogFilterSections';
import { fireEvent, render, screen } from '@testing-library/react';

const baseProps = {
  minPrice: 0,
  maxPrice: 100,
  currentMinPrice: 0,
  currentMaxPrice: 100,
  onPriceRangeChange: vi.fn(),
  showDiscountedOnly: false,
  onDiscountToggle: vi.fn(),
};

describe('CatalogFilterSections', () => {
  it('renders the titled Precios and Ofertas sections', () => {
    render(<CatalogFilterSections {...baseProps} />);

    expect(screen.getByText('Precios')).toBeDefined();
    expect(screen.getByText('Ofertas')).toBeDefined();
    expect(screen.getByText('Solo ofertas')).toBeDefined();
  });

  it('embeds the compact price filter so it paints no card and uses the small header', () => {
    render(<CatalogFilterSections {...baseProps} />);

    const priceFilter = screen.getByTestId('price-range');
    expect(priceFilter.getAttribute('data-variant')).toBe('embedded');
    expect(priceFilter.getAttribute('data-compact')).toBe('true');
  });

  it('toggles the offers switch through the shared discount handler', () => {
    const onDiscountToggle = vi.fn();

    render(<CatalogFilterSections {...baseProps} onDiscountToggle={onDiscountToggle} />);

    fireEvent.click(screen.getByTestId('offers-switch'));

    expect(onDiscountToggle).toHaveBeenCalledWith(true);
  });
});
