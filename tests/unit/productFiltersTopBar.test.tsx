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
import { render } from '@testing-library/react';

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
