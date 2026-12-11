import * as schema from '@/core/database/schema';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const migrationPath = resolve(process.cwd(), 'migrations/0060_storage_stock_history.sql');

describe('storage stock history schema and migration 0060', () => {
  it('exports inventoryAuditLogs table from schema barrel with expected columns', () => {
    const table = schema.inventoryAuditLogs;
    expect(table).toBeDefined();
    expect(table.businessId).toBeDefined();
    expect(table.productId).toBeDefined();
    expect(table.productTitle).toBeDefined();
    expect(table.actorUserId).toBeDefined();
    expect(table.source).toBeDefined();
    expect(table.previousStock).toBeDefined();
    expect(table.newStock).toBeDefined();
    expect(table.delta).toBeDefined();
    expect(table.createdAt).toBeDefined();
  });

  it('defines an additive, idempotent, RLS-enabled SQL migration', () => {
    const sql = readFileSync(migrationPath, 'utf8');

    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "public"."inventory_audit_logs"');
    expect(sql).toContain('ON DELETE SET NULL');
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).not.toMatch(/DROP TABLE|DROP COLUMN/i);
  });
});
