'use server';

import { db } from '@/core/database/client';
import { productCategories, products } from '@/core/database/schema';
import { getBusinessEntitlements } from '@/core/entitlements';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireAccess } from './authz';
import { recordInventoryAudit } from './inventoryAudit';

export type BulkUpdatePayload =
  | { type: 'status'; status: 'ACTIVO' | 'NO ACTIVO' }
  | { type: 'category'; categoryName: string | null }
  | { type: 'stock'; stock: number };

export interface BulkUpdateResult {
  success: boolean;
  updatedIds?: string[];
  error?: string;
}

const MAX_BULK_IDS = 500;

type ProductUpdateFields = Partial<typeof products.$inferInsert>;
type ResolveUpdateResult = { fields: ProductUpdateFields } | { error: string };

function validateRequest(uniqueIds: string[], payload: BulkUpdatePayload): string | null {
  if (uniqueIds.length === 0) {
    return 'Selecciona al menos un producto para actualizar';
  }
  if (uniqueIds.length > MAX_BULK_IDS) {
    return `Solo puedes actualizar hasta ${MAX_BULK_IDS} productos a la vez`;
  }
  if (payload.type === 'stock' && (!Number.isInteger(payload.stock) || payload.stock < 0)) {
    return 'El stock debe ser un número entero igual o mayor a 0';
  }
  if (payload.type === 'status' && payload.status !== 'ACTIVO' && payload.status !== 'NO ACTIVO') {
    return 'Estado no válido';
  }
  return null;
}

async function resolveStatusUpdate(
  businessId: string,
  uniqueIds: string[],
  status: 'ACTIVO' | 'NO ACTIVO',
): Promise<ResolveUpdateResult> {
  const nextIsAvailable = status === 'ACTIVO';
  if (!nextIsAvailable) {
    return { fields: { isAvailable: false } };
  }

  const entitlements = await getBusinessEntitlements(businessId);
  if (entitlements.maxProducts === -1) {
    return { fields: { isAvailable: true } };
  }

  const [activeRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .where(and(eq(products.businessId, businessId), eq(products.isAvailable, true)));

  const [inactiveSelectedRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .where(
      and(
        eq(products.businessId, businessId),
        inArray(products.id, uniqueIds),
        eq(products.isAvailable, false),
      ),
    );

  const activeCount = Number(activeRow?.count ?? 0);
  const newlyActivated = Number(inactiveSelectedRow?.count ?? 0);

  if (activeCount + newlyActivated > entitlements.maxProducts) {
    return {
      error: `No puedes activar ${newlyActivated} producto(s): superarías el límite de ${entitlements.maxProducts} productos activos de tu plan.`,
    };
  }

  return { fields: { isAvailable: true } };
}

async function resolveCategoryUpdate(
  businessId: string,
  categoryName: string | null,
): Promise<ResolveUpdateResult> {
  const trimmed = categoryName?.trim() ?? '';
  if (!trimmed || trimmed === 'Sin categoria') {
    return { fields: { categoryId: null } };
  }

  const category = await db.query.productCategories.findFirst({
    where: and(eq(productCategories.businessId, businessId), eq(productCategories.name, trimmed)),
    columns: { id: true },
  });

  if (!category) {
    return { error: 'La categoría seleccionada no existe en este negocio' };
  }

  return { fields: { categoryId: category.id } };
}

/**
 * Updates status, category, or stock for multiple products belonging to a business.
 */
export async function bulkUpdateProducts(
  businessSlug: string,
  productIds: string[],
  payload: BulkUpdatePayload,
): Promise<BulkUpdateResult> {
  try {
    const uniqueIds = [...new Set(productIds.map((id) => id.trim()).filter(Boolean))];
    const validationError = validateRequest(uniqueIds, payload);
    if (validationError) {
      return { success: false, error: validationError };
    }

    const { businessId, userId } = await requireAccess(businessSlug, 'products.edit');

    let previousStockRows: { id: string; title: string; stock: number }[] = [];
    if (payload.type === 'stock') {
      previousStockRows = await db
        .select({ id: products.id, title: products.title, stock: products.stock })
        .from(products)
        .where(and(eq(products.businessId, businessId), inArray(products.id, uniqueIds)));
    }

    let resolved: ResolveUpdateResult;
    if (payload.type === 'status') {
      resolved = await resolveStatusUpdate(businessId, uniqueIds, payload.status);
    } else if (payload.type === 'category') {
      resolved = await resolveCategoryUpdate(businessId, payload.categoryName);
    } else {
      resolved = { fields: { stock: payload.stock } };
    }

    if ('error' in resolved) {
      return { success: false, error: resolved.error };
    }

    const updated = await db
      .update(products)
      .set({
        ...resolved.fields,
        updatedAt: new Date(),
      })
      .where(and(eq(products.businessId, businessId), inArray(products.id, uniqueIds)))
      .returning({ id: products.id });

    if (updated.length === 0) {
      return { success: false, error: 'No se encontraron productos autorizados para actualizar' };
    }

    if (payload.type === 'stock' && previousStockRows.length > 0) {
      const updatedSet = new Set(updated.map((row) => row.id));
      await recordInventoryAudit(
        previousStockRows
          .filter((row) => updatedSet.has(row.id))
          .map((row) => ({
            businessId,
            productId: row.id,
            productTitle: row.title,
            actorUserId: userId,
            source: 'bulk' as const,
            previousStock: row.stock,
            newStock: payload.stock,
          })),
      );
    }

    revalidatePath(`/${businessSlug}`);
    revalidatePath(`/${businessSlug}/storage`);

    return {
      success: true,
      updatedIds: updated.map((row) => row.id),
    };
  } catch (error: unknown) {
    const err = error instanceof Error ? error : new Error(String(error));
    return { success: false, error: err.message || 'No se pudieron actualizar los productos' };
  }
}
