import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useParams: () => ({ slug: 'store-1' }) }));
vi.mock('@/features/storage/actions', () => ({
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
  updateCategory: vi.fn(),
}));
vi.mock('@/app/(main)/home/components/AddCategoryModal', () => ({
  AddCategoryModal: () => null,
}));
vi.mock('@/app/(main)/home/components/EditCategoryModal', () => ({
  EditCategoryModal: () => null,
}));
vi.mock('@/shared/components/ui', () => ({
  Button: () => null,
  Dialog: () => null,
  Icon: () => null,
}));
vi.mock('@/shared/components/ui/feedback/AlertSnackbar', () => ({
  AlertSnackbar: () => null,
}));

import FeaturedItems from '@/app/(main)/home/FeaturedItems';
import type { ProductCategory } from '@/core/database/schema';

const categories = [
  {
    id: 'category-1',
    name: 'Ropa',
    businessId: 'store-1',
    imageUrl: null,
    displayOrder: 0,
  },
] as ProductCategory[];

describe('FeaturedItems balanced layout', () => {
  it('shows Sin categoría as the default selection without a title', () => {
    render(
      <FeaturedItems
        isBalancedTemplate
        categories={[]}
        selectedCategoryIds={[]}
        onCategorySelect={vi.fn()}
      />,
    );

    expect(screen.queryByRole('heading', { name: 'Categorías' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sin categoría' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('clears the selected category when Sin categoría is selected', () => {
    const onCategorySelect = vi.fn();

    render(
      <FeaturedItems
        isBalancedTemplate
        categories={categories}
        selectedCategoryIds={['category-1']}
        onCategorySelect={onCategorySelect}
      />,
    );

    expect(screen.getByRole('button', { name: 'Ropa' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Sin categoría' }));

    expect(onCategorySelect).toHaveBeenCalledWith(null);
  });
});
