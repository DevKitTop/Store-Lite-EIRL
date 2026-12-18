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

  it('keeps the Solo ofertas filter on the default bar variant', () => {
    const onDiscountToggle = vi.fn();
    render(<ProductFiltersTopBar {...baseProps} onDiscountToggle={onDiscountToggle} />);

    fireEvent.click(screen.getByText('Solo ofertas'));

    expect(onDiscountToggle).toHaveBeenCalledWith(true);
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

  it('limits the brand list and reveals the rest with Más marcas', () => {
    const brandOptions = Array.from({ length: 7 }, (_, index) => ({
      id: `brand-${index}`,
      label: `Brand ${index}`,
    }));

    render(<ProductFiltersTopBar {...baseProps} variant="cards" brandOptions={brandOptions} />);

    expect(screen.getByText('Brand 0')).toBeDefined();
    expect(screen.queryByText('Brand 5')).toBeNull();
    expect(screen.queryByText('Brand 6')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Más marcas' }));

    expect(screen.getByText('Brand 5')).toBeDefined();
    expect(screen.getByText('Brand 6')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Mostrar menos' })).toBeDefined();
  });

  it('keeps a selected brand visible when it falls past the collapsed limit', () => {
    const brandOptions = Array.from({ length: 7 }, (_, index) => ({
      id: `brand-${index}`,
      label: `Brand ${index}`,
    }));

    render(
      <ProductFiltersTopBar
        {...baseProps}
        variant="cards"
        brandOptions={brandOptions}
        selectedBrands={['brand-6']}
      />,
    );

    expect(screen.getByText('Brand 6')).toBeDefined();
    expect(screen.queryByText('Brand 5')).toBeNull();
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

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Marcas' })).getByRole('button', {
        name: 'Limpiar filtros',
      }),
    );

    expect(onClearFilters).toHaveBeenCalledOnce();
  });
});
