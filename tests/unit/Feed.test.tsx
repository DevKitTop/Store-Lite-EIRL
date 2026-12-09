import Feed from '@/app/(main)/home/Feed';
import { render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/(main)/home/components/ProductItem', () => ({
  default: ({ product }: { product: { id: string } }) =>
    React.createElement('div', { 'data-testid': 'product-item' }, product.id),
}));

const products = Array.from({ length: 8 }, (_, index) => ({ id: `p${index + 1}` })) as never[];

function renderedOrder(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll('[data-testid="product-item"], [data-testid="grid-slot"]'),
  ).map((node) =>
    node.getAttribute('data-testid') === 'grid-slot' ? 'slot' : (node.textContent ?? ''),
  );
}

describe('Feed grid slot', () => {
  it('renders products only when no slot is provided', () => {
    const { container } = render(<Feed products={products} />);

    expect(renderedOrder(container)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
  });

  it('inserts the slot after the requested number of products', () => {
    const { container } = render(
      <Feed products={products} gridSlot={<div data-testid="grid-slot" />} gridSlotAfter={6} />,
    );

    expect(renderedOrder(container)).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
      'p6',
      'slot',
      'p7',
      'p8',
    ]);
  });

  it('clamps the slot to the end when there are fewer products', () => {
    const { container } = render(
      <Feed
        products={products.slice(0, 3)}
        gridSlot={<div data-testid="grid-slot" />}
        gridSlotAfter={6}
      />,
    );

    expect(renderedOrder(container)).toEqual(['p1', 'p2', 'p3', 'slot']);
  });

  it('renders the slot when there are no products', () => {
    const { container } = render(
      <Feed products={[]} gridSlot={<div data-testid="grid-slot" />} gridSlotAfter={6} />,
    );

    expect(renderedOrder(container)).toEqual(['slot']);
  });
});
