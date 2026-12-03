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
  it('renders the filter chips and the sort control', () => {
    render(<MinimalistFilters {...createProps()} />);

    expect(screen.getByRole('button', { name: /Categorías/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Precio/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /Marcas/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /Ofertas/ })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Todos los filtros' })).toBeDefined();
    expect(screen.getByRole('button', { name: /Ordenar por/ })).toBeDefined();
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

  it('opens and closes the all-filters drawer', () => {
    render(<MinimalistFilters {...createProps()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Todos los filtros' }));
    expect(screen.getByTestId('minimalist-filters-drawer')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar filtros' }));
    expect(screen.queryByTestId('minimalist-filters-drawer')).toBeNull();
  });

  it('changes the sort option from the sort popover', () => {
    const onSortChange = vi.fn();
    render(<MinimalistFilters {...createProps({ onSortChange })} />);

    fireEvent.click(screen.getByRole('button', { name: /Ordenar por/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Precio: menor a mayor' }));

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
