import type { Product } from '../data';
import { parsePriceValue } from './currency';

export type QuickView =
  | 'all'
  | 'published'
  | 'draft'
  | 'low-stock'
  | 'out-of-stock'
  | 'no-photo'
  | 'no-sales';

export interface QuickViewOption {
  id: QuickView;
  label: string;
}

/** Quick views from the /storage template, in the same order. */
export const QUICK_VIEWS: readonly QuickViewOption[] = [
  { id: 'all', label: 'Todos' },
  { id: 'published', label: 'Publicados' },
  { id: 'draft', label: 'Sin publicar' },
  { id: 'low-stock', label: 'Stock bajo' },
  { id: 'out-of-stock', label: 'Agotados' },
  { id: 'no-photo', label: 'Sin foto' },
  { id: 'no-sales', label: 'Sin ventas 30 d' },
] as const;

const LOW_STOCK_THRESHOLD = 10;

function hasSalesInLast30Days(product: Product): boolean {
  const value = product.metadata?.salesLast30Days;
  return typeof value === 'number' ? value > 0 : false;
}

/** Applies one template quick view over the product list. */
export function filterByQuickView(products: Product[], view: QuickView): Product[] {
  switch (view) {
    case 'published':
      return products.filter((p) => p.status === 'ACTIVO');
    case 'draft':
      return products.filter((p) => p.status === 'NO ACTIVO');
    case 'low-stock':
      return products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD);
    case 'out-of-stock':
      return products.filter((p) => p.stock === 0);
    case 'no-photo':
      return products.filter((p) => !p.image);
    case 'no-sales':
      return products.filter((p) => !hasSalesInLast30Days(p));
    case 'all':
    default:
      return products;
  }
}

/** Counts used by the "Catálogo listo para vender" banner. */
export function catalogHealth(products: Product[]) {
  const noPhoto = products.filter((p) => !p.image).length;
  const noDescription = products.filter((p) => !p.description?.trim()).length;
  const priceToReview = products.filter((p) => parsePriceValue(p.price) <= 0).length;
  const ready = products.filter(
    (p) => p.image && p.description?.trim() && parsePriceValue(p.price) > 0,
  ).length;

  return {
    total: products.length,
    ready,
    noPhoto,
    noDescription,
    priceToReview,
    noSales: products.filter((p) => !hasSalesInLast30Days(p)).length,
    // The template shows "categorías de importación"; this project has no
    // import-category field, so it is reported honestly as 0 until one exists.
    importCategories: 0,
    percentReady: products.length === 0 ? 0 : Math.round((ready / products.length) * 100),
  };
}
