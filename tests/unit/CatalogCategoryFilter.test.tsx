import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt }: { alt?: string }) => React.createElement('img', { alt }),
}));
vi.mock('@/shared/components/ui/data-display/Icon', () => ({
  Icon: () => null,
}));

import { CatalogCategoryFilter } from '@/app/[slug]/(app)/components/CatalogCategoryFilter';
import { fireEvent, render, screen } from '@testing-library/react';

const categories = [
  { id: 'c1', name: 'Ropa', imageUrl: 'https://example.com/ropa.jpg' },
  { id: 'c2', name: 'Calzado', imageUrl: null },
] as never[];

describe('CatalogCategoryFilter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the trigger with the "all categories" summary', () => {
    render(
      <CatalogCategoryFilter
        categories={categories}
        selectedCategories={[]}
        onCategoryChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Categorías')).toBeDefined();
    expect(screen.getByRole('button', { name: /Todas las categorías/ })).toBeDefined();
  });

  it('opens the dropdown and lists each category with its image', () => {
    render(
      <CatalogCategoryFilter
        categories={categories}
        selectedCategories={[]}
        onCategoryChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Todas las categorías/ }));

    expect(screen.getByText('Ropa')).toBeDefined();
    expect(screen.getByText('Calzado')).toBeDefined();
    // Only the category with an image renders it; the other falls back to text.
    expect(document.querySelectorAll('img')).toHaveLength(1);
  });

  it('toggles a category on click and keeps the dropdown open', () => {
    const onCategoryChange = vi.fn();

    render(
      <CatalogCategoryFilter
        categories={categories}
        selectedCategories={[]}
        onCategoryChange={onCategoryChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Todas las categorías/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ropa' }));

    expect(onCategoryChange).toHaveBeenCalledWith('c1', true);
    // Multi-select: the panel stays open.
    expect(screen.getByText('Calzado')).toBeDefined();
  });

  it('shows the selected count and marks active options', () => {
    render(
      <CatalogCategoryFilter
        categories={categories}
        selectedCategories={['c1']}
        onCategoryChange={vi.fn()}
      />,
    );

    expect(screen.getByText('1 categoría')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /1 categoría/ }));

    expect(screen.getByRole('button', { name: 'Ropa' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Calzado' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('closes the dropdown with Escape', () => {
    render(
      <CatalogCategoryFilter
        categories={categories}
        selectedCategories={[]}
        onCategoryChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Todas las categorías/ }));
    expect(screen.getByText('Ropa')).toBeDefined();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByText('Ropa')).toBeNull();
  });

  it('disables the trigger when the store has no categories', () => {
    render(
      <CatalogCategoryFilter categories={[]} selectedCategories={[]} onCategoryChange={vi.fn()} />,
    );

    expect(screen.getByRole('button', { name: /Todas las categorías/ })).toBeDisabled();
  });
});
