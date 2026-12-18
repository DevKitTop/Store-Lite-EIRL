'use server';

import { db } from '@/core/database/client';
import {
  inventoryAuditLogs,
  productMedia,
  products,
  profiles,
  stockMovements,
  type InventoryAuditSource,
} from '@/core/database/schema';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { requireAccess } from './authz';

export type StockHistoryFilter = 'all' | 'adjustments' | 'sales';
export type StockHistorySource = InventoryAuditSource | 'sale';

export interface StockHistoryItem {
  id: string;
  productId: string | null;
  productTitle: string;
  productImage: string | null;
  source: StockHistorySource;
  previousStock: number | null;
  newStock: number | null;
  delta: number;
  actorLabel: string;
  createdAt: string;
}

export interface StockHistoryResult {
  success: boolean;
  items: StockHistoryItem[];
  total: number;
  page: number;
  totalPages: number;
  error?: string;
}

const MAX_SOURCE_ROWS = 200;

async function fetchActorLabels(actorIds: string[]): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(actorIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const rows = await db
    .select({ id: profiles.id, fullName: profiles.fullName, email: profiles.email })
    .from(profiles)
    .where(inArray(profiles.id, uniqueIds));

  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.id, row.fullName?.trim() || row.email || 'Usuario');
  }
  return map;
}

async function fetchProductTitles(productIds: string[]): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const rows = await db
    .select({ id: products.id, title: products.title })
    .from(products)
    .where(inArray(products.id, uniqueIds));

  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.id, row.title);
  }
  return map;
}

async function fetchProductImages(productIds: (string | null)[]): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(productIds.filter((id): id is string => Boolean(id)))];
  if (uniqueIds.length === 0) return new Map();

  const rows = await db
    .select({ productId: productMedia.productId, mediaUrl: productMedia.mediaUrl })
    .from(productMedia)
    .where(inArray(productMedia.productId, uniqueIds))
    .orderBy(asc(productMedia.displayOrder));

  const map = new Map<string, string>();
  for (const row of rows) {
    if (!map.has(row.productId) && row.mediaUrl) {
      map.set(row.productId, row.mediaUrl);
    }
  }
  return map;
}

async function loadAuditEntries(businessId: string): Promise<StockHistoryItem[]> {
  const rows = await db
    .select({
      id: inventoryAuditLogs.id,
      productId: inventoryAuditLogs.productId,
      productTitle: inventoryAuditLogs.productTitle,
      actorUserId: inventoryAuditLogs.actorUserId,
      source: inventoryAuditLogs.source,
      previousStock: inventoryAuditLogs.previousStock,
      newStock: inventoryAuditLogs.newStock,
      delta: inventoryAuditLogs.delta,
      createdAt: inventoryAuditLogs.createdAt,
    })
    .from(inventoryAuditLogs)
    .where(eq(inventoryAuditLogs.businessId, businessId))
    .orderBy(desc(inventoryAuditLogs.createdAt))
    .limit(MAX_SOURCE_ROWS);

  const actorLabels = await fetchActorLabels(rows.map((row) => row.actorUserId));

  return rows.map((row) => ({
    id: `audit-${row.id}`,
    productId: row.productId,
    productTitle: row.productTitle,
    productImage: null,
    source: row.source,
    previousStock: row.previousStock,
    newStock: row.newStock,
    delta: row.delta,
    actorLabel: actorLabels.get(row.actorUserId) ?? 'Usuario',
    createdAt: row.createdAt.toISOString(),
  }));
}

async function loadSaleEntries(businessId: string): Promise<StockHistoryItem[]> {
  const rows = await db
    .select({
      id: stockMovements.id,
      sourceType: stockMovements.sourceType,
      items: stockMovements.items,
      outcome: stockMovements.outcome,
      createdAt: stockMovements.createdAt,
    })
    .from(stockMovements)
    .where(eq(stockMovements.businessId, businessId))
    .orderBy(desc(stockMovements.createdAt))
    .limit(MAX_SOURCE_ROWS);

  const appliedItems = rows.flatMap((row) =>
    (row.items ?? [])
      .filter((item) => item.applied !== false && item.quantity > 0)
      .map((item, idx) => ({ row, item, idx })),
  );

  const titles = await fetchProductTitles(appliedItems.map((entry) => entry.item.productId));

  return appliedItems.map(({ row, item, idx }) => ({
    id: `sale-${row.id}-${idx}`,
    productId: item.productId,
    productTitle: titles.get(item.productId) ?? 'Producto eliminado',
    productImage: null,
    source: 'sale' as const,
    previousStock: null,
    newStock: null,
    delta: -Math.abs(item.quantity),
    actorLabel: 'Venta online',
    createdAt: row.createdAt.toISOString(),
  }));
}

/**
 * Fetches unified chronological stock history (storage adjustments + online sales).
 */
export async function getStockHistory(
  businessSlug: string,
  options: { filter?: StockHistoryFilter; page?: number; pageSize?: number } = {},
): Promise<StockHistoryResult> {
  const filter = options.filter ?? 'all';
  const pageSize = Math.min(Math.max(1, options.pageSize ?? 20), 50);
  const requestedPage = Math.max(1, options.page ?? 1);

  try {
    const { businessId } = await requireAccess(businessSlug, 'products.view');

    const [auditItems, saleItems] = await Promise.all([
      filter === 'sales' ? Promise.resolve([]) : loadAuditEntries(businessId),
      filter === 'adjustments' ? Promise.resolve([]) : loadSaleEntries(businessId),
    ]);

    const merged = [...auditItems, ...saleItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const total = merged.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const start = (page - 1) * pageSize;
    const pageItems = merged.slice(start, start + pageSize);
    const imagesByProductId = await fetchProductImages(pageItems.map((item) => item.productId));

    return {
      success: true,
      items: pageItems.map((item) => ({
        ...item,
        productImage: item.productId ? (imagesByProductId.get(item.productId) ?? null) : null,
      })),
      total,
      page,
      totalPages,
    };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    return {
      success: false,
      items: [],
      total: 0,
      page: 1,
      totalPages: 1,
      error: err.message || 'No se pudo cargar el historial de stock',
    };
  }
}
