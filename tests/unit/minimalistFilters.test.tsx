import {
  MinimalistFilters,
  sortMinimalistProducts,
  type MinimalistSortOption,
} from '@/app/[slug]/(app)/components/MinimalistFilters';
import type { ProductWithRelations } from '@/features/products/types/productTypes';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const categories = [{ id: 'c1', name: 'Ropa' }] as never;
const brandOptions = [{ id: 'b1', label: 'Marca' }];

function createProps(overrides: Record<string, unknown> = {}) {
  return {
    categories,
    selectedCategories: [] as string[],
    onCategoryChange: vi.fn(),
    minPrice: 0,
    maxPrice: 100,
    currentMinPrice: 0,
    currentMaxPrice: 100,
    onPriceRangeChange: vi.fn(),
    showDiscountedOnly: false,
    onDiscountToggle: vi.fn(),
    brandOptions,
    selectedBrands: [] as string[],
    onBrandChange: vi.fn(),
    onClearFilters: vi.fn(),
    hasActiveFilters: false,
    sortBy: 'relevance' as MinimalistSortOption,
    onSortChange: vi.fn(),
    ...overrides,
  };
}

describe('MinimalistFilters', () => {
  it('renders the filter chips and sort control without a redundant all-filters button', () => {
    render(<MinimalistFilters {...createProps()} />);

    expect(screen.getByRole('button', { name: /Categorías/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Precio/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /Marcas/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /Ofertas/ })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Todos los filtros' })).toBeNull();
    expect(screen.getByTestId('minimalist-sort')).toBeDefined();
  });

  it('opens the categories popover and toggles a category', () => {
    const onCategoryChange = vi.fn();
    render(<MinimalistFilters {...createProps({ onCategoryChange })} />);

    fireEvent.click(screen.getByRole('button', { name: /Categorías/ }));

    const checkbox = screen.getByText('Ropa').closest('label')?.querySelector('md-checkbox');
    expect(checkbox).not.toBeNull();
    if (checkbox) {
      (checkbox as unknown as { checked: boolean }).checked = true;
      fireEvent.change(checkbox);
    }

    expect(onCategoryChange).toHaveBeenCalledWith('c1', true);
  });

  it('keeps only one filter popover open at a time', () => {
    render(<MinimalistFilters {...createProps()} />);

    fireEvent.click(screen.getByRole('button', { name: /^Precio/ }));
    expect(screen.getByRole('group', { name: 'Precio' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Marcas/ }));
    expect(screen.queryByRole('group', { name: 'Precio' })).toBeNull();
    expect(screen.getByText('Marca')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /^Ofertas/ }));
    expect(screen.queryByText('Marca')).toBeNull();
    expect(screen.getByRole('group', { name: 'Ofertas' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Categorías/ }));
    expect(screen.queryByRole('group', { name: 'Ofertas' })).toBeNull();
    expect(screen.getByText('Ropa')).toBeDefined();
  });

  it('shows a clear-filters action only when filters are active', () => {
    const onClearFilters = vi.fn();
    const { rerender } = render(<MinimalistFilters {...createProps({ onClearFilters })} />);

    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).toBeNull();

    rerender(<MinimalistFilters {...createProps({ hasActiveFilters: true, onClearFilters })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(onClearFilters).toHaveBeenCalledOnce();
  });

  it('uses the flat price range variant inside the price popover', () => {
    render(<MinimalistFilters {...createProps()} />);

    fireEvent.click(screen.getByRole('button', { name: /^Precio/ }));

    expect(
      screen.getByRole('group', { name: 'Precio' }).querySelector('[data-variant="popover"]'),
    ).not.toBeNull();
  });

  it('changes the sort option from the sort popover', () => {
    const onSortChange = vi.fn();
    render(<MinimalistFilters {...createProps({ onSortChange })} />);

    const sort = screen.getByTestId('minimalist-sort') as HTMLElement & {
      value?: string;
    };
    sort.value = 'price-asc';
    fireEvent.input(sort);

    expect(onSortChange).toHaveBeenCalledWith('price-asc');
  });
});

describe('sortMinimalistProducts', () => {
  const products = [
    { id: 'a', price: '100', secondPrice: null },
    { id: 'b', price: '50', secondPrice: null },
    { id: 'c', price: '200', secondPrice: '120' },
  ] as unknown as ProductWithRelations[];

  it('keeps the original order for relevance', () => {
    expect(sortMinimalistProducts(products, 'relevance')).toBe(products);
  });

  it('sorts by the effective price ascending and descending', () => {
    expect(sortMinimalistProducts(products, 'price-asc').map((p) => p.id)).toEqual(['b', 'a', 'c']);
    expect(sortMinimalistProducts(products, 'price-desc').map((p) => p.id)).toEqual([
      'c',
      'a',
      'b',
    ]);
  });
});
