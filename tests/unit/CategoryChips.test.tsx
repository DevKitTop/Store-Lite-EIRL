import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CategoryChips } from '@/app/[slug]/(app)/components/CategoryChips';

const categories = [
  { id: 'c1', name: 'Ropa' },
  { id: 'c2', name: 'Calzado' },
];

describe('CategoryChips', () => {
  it('renders the reset chip and one chip per category', () => {
    render(
      <CategoryChips categories={categories} selectedCategoryIds={[]} onSelectCategory={vi.fn()} />,
    );

    expect(screen.getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Ropa' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Calzado' })).toBeDefined();
  });

  it('selects a category and clears it when the active chip is pressed again', () => {
    const onSelectCategory = vi.fn();
    const { rerender } = render(
      <CategoryChips
        categories={categories}
        selectedCategoryIds={[]}
        onSelectCategory={onSelectCategory}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ropa' }));
    expect(onSelectCategory).toHaveBeenLastCalledWith('c1');

    rerender(
      <CategoryChips
        categories={categories}
        selectedCategoryIds={['c1']}
        onSelectCategory={onSelectCategory}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ropa' }));
    expect(onSelectCategory).toHaveBeenLastCalledWith(null);
  });

  it('marks the selected category as pressed and the reset as not pressed', () => {
    render(
      <CategoryChips
        categories={categories}
        selectedCategoryIds={['c2']}
        onSelectCategory={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Calzado' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });
});
