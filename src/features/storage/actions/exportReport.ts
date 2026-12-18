'use server';

import { db } from '@/core/database/client';
import { productCategories, products, stockMovements } from '@/core/database/schema';
import { and, eq, gte, lte, type SQL } from 'drizzle-orm';
import { requireAccess } from './authz';

export type SellerRangePreset = '30d' | 'month' | 'all' | 'custom';

export interface SalesByDatePoint {
  date: string;
  unitsSold: number;
  salesCount: number;
}

export interface SalesByCategoryPoint {
  category: string;
  unitsSold: number;
}

export interface ProductSalesMetric {
  productId: string;
  title: string;
  stock: number;
  unitsSold: number;
}

export interface NewProductMetric {
  productId: string;
  title: string;
  stock: number;
  createdAt: string;
}

export interface SellerExportReport {
  generatedAt: string;
  periodLabel: string;
  summary: {
    totalProducts: number;
    activeProducts: number;
    totalStock: number;
    totalUnitsSold: number;
    totalSalesEvents: number;
  };
  salesByDate: SalesByDatePoint[];
  salesByCategory: SalesByCategoryPoint[];
  topSelling: ProductSalesMetric[];
  leastSelling: ProductSalesMetric[];
  newProducts: NewProductMetric[];
}

export interface SellerExportReportResult {
  success: boolean;
  report?: SellerExportReport;
  error?: string;
}

export interface SellerExportReportOptions {
  rangePreset?: SellerRangePreset;
  startDate?: string;
  endDate?: string;
  days?: number;
}

const MAX_RANKING_ITEMS = 10;

function resolveDateRange(options: SellerExportReportOptions): {
  sinceDate: Date | null;
  untilDate: Date | null;
  periodLabel: string;
} {
  if (options.startDate || options.endDate) {
    const sinceDate = options.startDate ? new Date(`${options.startDate}T00:00:00.000Z`) : null;
    const untilDate = options.endDate ? new Date(`${options.endDate}T23:59:59.999Z`) : null;
    const fromLabel = options.startDate || 'inicio';
    const toLabel = options.endDate || 'hoy';
    return {
      sinceDate: sinceDate && !Number.isNaN(sinceDate.getTime()) ? sinceDate : null,
      untilDate: untilDate && !Number.isNaN(untilDate.getTime()) ? untilDate : null,
      periodLabel: `Del ${fromLabel} al ${toLabel}`,
    };
  }

  if (options.rangePreset === 'all') {
    return { sinceDate: null, untilDate: null, periodLabel: 'Desde el inicio del negocio' };
  }

  if (options.rangePreset === 'month') {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return { sinceDate: monthStart, untilDate: null, periodLabel: 'Este mes' };
  }

  const days = Math.min(Math.max(1, Math.trunc(options.days ?? 30)), 90);
  return {
    sinceDate: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
    untilDate: null,
    periodLabel: `Últimos ${days} días`,
  };
}

/**
 * Aggregates inventory and sales metrics for the seller PDF report.
 */
export async function getSellerExportReport(
  businessSlug: string,
  options: SellerExportReportOptions = {},
): Promise<SellerExportReportResult> {
  try {
    const { businessId } = await requireAccess(businessSlug, 'products.view');
    const { sinceDate, untilDate, periodLabel } = resolveDateRange(options);

    const movementConditions: SQL[] = [eq(stockMovements.businessId, businessId)];
    if (sinceDate) movementConditions.push(gte(stockMovements.createdAt, sinceDate));
    if (untilDate) movementConditions.push(lte(stockMovements.createdAt, untilDate));

    const [productRows, movementRows, categoryRows] = await Promise.all([
      db
        .select({
          id: products.id,
          title: products.title,
          categoryId: products.categoryId,
          stock: products.stock,
          price: products.price,
          isAvailable: products.isAvailable,
          createdAt: products.createdAt,
        })
        .from(products)
        .where(eq(products.businessId, businessId)),
      db
        .select({
          items: stockMovements.items,
          createdAt: stockMovements.createdAt,
        })
        .from(stockMovements)
        .where(and(...movementConditions)),
      db
        .select({
          id: productCategories.id,
          name: productCategories.name,
        })
        .from(productCategories)
        .where(eq(productCategories.businessId, businessId)),
    ]);

    const categoryNamesById = new Map(categoryRows.map((cat) => [cat.id, cat.name]));
    const productCategoryById = new Map(
      productRows.map((p) => [
        p.id,
        p.categoryId ? (categoryNamesById.get(p.categoryId) ?? 'Sin categoría') : 'Sin categoría',
      ]),
    );

    const unitsByProduct = new Map<string, number>();
    const unitsByCategory = new Map<string, number>();
    const byDate = new Map<string, { unitsSold: number; salesCount: number }>();
    let totalUnitsSold = 0;

    for (const movement of movementRows) {
      const dateKey = movement.createdAt.toISOString().slice(0, 10);
      const dayBucket = byDate.get(dateKey) ?? { unitsSold: 0, salesCount: 0 };
      let eventUnits = 0;

      for (const item of movement.items ?? []) {
        if (item.applied === false || item.quantity <= 0) continue;
        const qty = Math.abs(item.quantity);
        unitsByProduct.set(item.productId, (unitsByProduct.get(item.productId) ?? 0) + qty);

        const categoryName = productCategoryById.get(item.productId) ?? 'Sin categoría';
        unitsByCategory.set(categoryName, (unitsByCategory.get(categoryName) ?? 0) + qty);
        eventUnits += qty;
      }

      if (eventUnits > 0) {
        dayBucket.unitsSold += eventUnits;
        dayBucket.salesCount += 1;
        byDate.set(dateKey, dayBucket);
        totalUnitsSold += eventUnits;
      }
    }

    const salesByDate: SalesByDatePoint[] = [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, stats]) => ({
        date,
        unitsSold: stats.unitsSold,
        salesCount: stats.salesCount,
      }));

    const salesByCategory: SalesByCategoryPoint[] = [...unitsByCategory.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .map(([category, unitsSold]) => ({ category, unitsSold }));

    const productMetrics: ProductSalesMetric[] = productRows.map((p) => ({
      productId: p.id,
      title: p.title,
      stock: p.stock,
      unitsSold: unitsByProduct.get(p.id) ?? 0,
    }));

    const topSelling = productMetrics
      .filter((item) => item.unitsSold > 0)
      .sort((a, b) => b.unitsSold - a.unitsSold || a.title.localeCompare(b.title, 'es'))
      .slice(0, MAX_RANKING_ITEMS);

    const leastSelling = [...productMetrics]
      .sort((a, b) => a.unitsSold - b.unitsSold || b.stock - a.stock)
      .slice(0, MAX_RANKING_ITEMS);

    const newProducts: NewProductMetric[] = [...productRows]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, MAX_RANKING_ITEMS)
      .map((p) => ({
        productId: p.id,
        title: p.title,
        stock: p.stock,
        createdAt: p.createdAt.toISOString(),
      }));

    return {
      success: true,
      report: {
        generatedAt: new Date().toISOString(),
        periodLabel,
        summary: {
          totalProducts: productRows.length,
          activeProducts: productRows.filter((p) => p.isAvailable).length,
          totalStock: productRows.reduce((sum, p) => sum + Math.max(0, p.stock), 0),
          totalUnitsSold,
          totalSalesEvents: salesByDate.reduce((sum, day) => sum + day.salesCount, 0),
        },
        salesByDate,
        salesByCategory,
        topSelling,
        leastSelling,
        newProducts,
      },
    };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    return {
      success: false,
      error: err.message || 'No se pudieron obtener las métricas de exportación',
    };
  }
}
