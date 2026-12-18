import { db } from '@/core/database/client';
import { inventoryAuditLogs, type InventoryAuditSource } from '@/core/database/schema';

export interface InventoryAuditEntry {
  businessId: string;
  productId: string | null;
  productTitle: string;
  actorUserId: string;
  source: InventoryAuditSource;
  previousStock: number;
  newStock: number;
}

/**
 * Records stock changes initiated from /storage.
 * Skips no-op updates for edit/bulk so only meaningful stock changes are stored.
 */
export async function recordInventoryAudit(entries: InventoryAuditEntry[]): Promise<void> {
  const validEntries = entries.filter(
    (entry) =>
      entry.source === 'create' ||
      entry.source === 'import' ||
      entry.previousStock !== entry.newStock,
  );

  if (validEntries.length === 0) {
    return;
  }

  await db.insert(inventoryAuditLogs).values(
    validEntries.map((entry) => ({
      businessId: entry.businessId,
      productId: entry.productId,
      productTitle: entry.productTitle,
      actorUserId: entry.actorUserId,
      source: entry.source,
      previousStock: entry.previousStock,
      newStock: entry.newStock,
      delta: entry.newStock - entry.previousStock,
    })),
  );
}
