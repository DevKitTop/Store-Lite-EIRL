import type { Product } from '@/features/storage/data';
import {
  catalogHealth,
  filterByQuickView,
  QUICK_VIEWS,
  type QuickView,
} from '@/features/storage/utils/quickViews';
import { describe, expect, it } from 'vitest';

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: Math.random().toString(36).slice(2),
    name: 'Producto',
    category: 'General',
    stock: 10,
    price: '10.00',
    currency: 'PEN',
    status: 'ACTIVO',
    image: '',
    description: 'Descripción',
    ...overrides,
  };
}

describe('storage quick views', () => {
  const products = [
    product({ stock: 20, status: 'ACTIVO' }),
    product({ stock: 0, status: 'NO ACTIVO' }),
    product({ stock: 3, status: 'ACTIVO' }),
    product({ stock: 50, status: 'NO ACTIVO' }),
    product({ stock: 50, status: 'ACTIVO', image: 'https://example.com/a.png' }),
  ];

  it('filters published, unpublished, low stock, out of stock and missing photo', () => {
    expect(filterByQuickView(products, 'published')).toHaveLength(3);
    expect(filterByQuickView(products, 'draft')).toHaveLength(2);
    expect(filterByQuickView(products, 'low-stock')).toHaveLength(1);
    expect(filterByQuickView(products, 'out-of-stock')).toHaveLength(1);
    expect(filterByQuickView(products, 'no-photo')).toHaveLength(4);
    expect(filterByQuickView(products, 'all')).toHaveLength(5);
  });

  it('computes catalog health from real product data', () => {
    const health = catalogHealth(products);

    expect(health.total).toBe(5);
    expect(health.noPhoto).toBe(4);
    expect(health.percentReady).toBe(20);
  });

  it('exposes every quick view from the template', () => {
    const ids = QUICK_VIEWS.map((view) => view.id);

    expect(ids).toEqual([
      'all',
      'published',
      'draft',
      'low-stock',
      'out-of-stock',
      'no-photo',
      'no-sales',
    ] satisfies QuickView[]);
    expect(QUICK_VIEWS.find((view) => view.id === 'draft')?.label).toBe('Sin publicar');
  });
});
