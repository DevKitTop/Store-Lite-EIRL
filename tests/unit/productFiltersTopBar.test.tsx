import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/(main)/home/components/PriceRangeFilter', () => ({
  PriceRangeFilter: () => null,
}));
vi.mock('@/shared/components/ui/inputs/DropdownCheckbox', () => ({
  DropdownCheckbox: () => null,
}));
vi.mock('@/shared/components/ui/inputs/Switch', () => ({
  Switch: () => null,
}));
vi.mock('@/shared/components/ui/buttons/IconButton', () => ({
  IconButton: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('button', null, children),
}));
vi.mock('@/shared/components/ui/data-display/Icon', () => ({
  Icon: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('span', null, children),
}));

import ProductFiltersTopBar from '@/app/(main)/home/components/ProductFiltersTopBar';
import { fireEvent, render, screen, within } from '@testing-library/react';

const baseProps = {
  categories: [],
  selectedCategories: [],
  onCategoryChange: vi.fn(),
  minPrice: 0,
  maxPrice: 100,
  currentMinPrice: 0,
  currentMaxPrice: 100,
  onPriceRangeChange: vi.fn(),
  showDiscountedOnly: false,
  onDiscountToggle: vi.fn(),
  brandOptions: [],
  selectedBrands: [],
  onBrandChange: vi.fn(),
  onClearFilters: vi.fn(),
  hasActiveFilters: false,
};

describe('ProductFiltersTopBar — layout variant', () => {
  it('defaults to the bar variant', () => {
    const { container } = render(<ProductFiltersTopBar {...baseProps} />);
    expect(container.firstElementChild?.getAttribute('data-variant')).toBe('bar');
  });

  it('marks the sidebar variant for the catalog template', () => {
    const { container } = render(<ProductFiltersTopBar {...baseProps} variant="sidebar" />);
    expect(container.firstElementChild?.getAttribute('data-variant')).toBe('sidebar');
  });
});

describe('ProductFiltersTopBar — cards variant', () => {
  it('marks the cards variant for the balanced template', () => {
    const { container } = render(<ProductFiltersTopBar {...baseProps} variant="cards" />);
    expect(container.firstElementChild?.getAttribute('data-variant')).toBe('cards');
  });

  it('resets the price range to the full bounds', () => {
    const onPriceRangeChange = vi.fn();
    render(
      <ProductFiltersTopBar
        {...baseProps}
        variant="cards"
        currentMinPrice={10}
        currentMaxPrice={90}
        onPriceRangeChange={onPriceRangeChange}
      />,
    );

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Precio' })).getByRole('button', {
        name: 'Limpiar',
      }),
    );

    expect(onPriceRangeChange).toHaveBeenCalledWith(0, 100);
  });

  it('clears each selected brand', () => {
    const onBrandChange = vi.fn();
    render(
      <ProductFiltersTopBar
        {...baseProps}
        variant="cards"
        brandOptions={[{ id: 'nike', label: 'Nike' }]}
        selectedBrands={['nike']}
        onBrandChange={onBrandChange}
      />,
    );

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Marcas' })).getByRole('button', {
        name: 'Limpiar',
      }),
    );

    expect(onBrandChange).toHaveBeenCalledWith('nike', false);
  });

  it('clears all filters', () => {
    const onClearFilters = vi.fn();
    render(
      <ProductFiltersTopBar
        {...baseProps}
        variant="cards"
        hasActiveFilters
        onClearFilters={onClearFilters}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(onClearFilters).toHaveBeenCalled();
  });
});
