import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { businesses } from './businesses';
import { products } from './products';

export const INVENTORY_AUDIT_SOURCES = ['create', 'edit', 'bulk', 'import'] as const;
export type InventoryAuditSource = (typeof INVENTORY_AUDIT_SOURCES)[number];

/**
 * Audit trail for stock changes initiated from /storage.
 * Sales-driven stock deductions remain in `stock_movements`.
 */
export const inventoryAuditLogs = pgTable(
  'inventory_audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    productTitle: text('product_title').notNull(),
    actorUserId: uuid('actor_user_id').notNull(),
    source: text('source', { enum: INVENTORY_AUDIT_SOURCES }).notNull(),
    previousStock: integer('previous_stock').notNull(),
    newStock: integer('new_stock').notNull(),
    delta: integer('delta').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    businessCreatedAtIdx: index('idx_inventory_audit_logs_business_created').on(
      table.businessId,
      table.createdAt.desc(),
    ),
    productIdIdx: index('idx_inventory_audit_logs_product_id').on(table.productId),
  }),
);

export type InventoryAuditLog = typeof inventoryAuditLogs.$inferSelect;
export type NewInventoryAuditLog = typeof inventoryAuditLogs.$inferInsert;
