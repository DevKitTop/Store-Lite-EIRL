import { recordInventoryAudit } from '@/features/storage/actions/inventoryAudit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockInsert, mockValues } = vi.hoisted(() => {
  const mockValues = vi.fn();
  const mockInsert = vi.fn(() => ({ values: mockValues }));
  return { mockInsert, mockValues };
});

vi.mock('@/core/database/client', () => ({
  db: {
    insert: mockInsert,
  },
}));

describe('recordInventoryAudit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockValues.mockResolvedValue(undefined);
  });

  it('computes delta and inserts audit rows for stock changes', async () => {
    await recordInventoryAudit([
      {
        businessId: 'biz-1',
        productId: 'prod-1',
        productTitle: 'Camisa',
        actorUserId: 'user-1',
        source: 'edit',
        previousStock: 10,
        newStock: 4,
      },
    ]);

    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockValues).toHaveBeenCalledWith([
      expect.objectContaining({
        businessId: 'biz-1',
        productId: 'prod-1',
        productTitle: 'Camisa',
        actorUserId: 'user-1',
        source: 'edit',
        previousStock: 10,
        newStock: 4,
        delta: -6,
      }),
    ]);
  });

  it('skips no-op edit or bulk entries where stock did not change', async () => {
    await recordInventoryAudit([
      {
        businessId: 'biz-1',
        productId: 'prod-1',
        productTitle: 'Camisa',
        actorUserId: 'user-1',
        source: 'edit',
        previousStock: 10,
        newStock: 10,
      },
      {
        businessId: 'biz-1',
        productId: 'prod-2',
        productTitle: 'Pantalón',
        actorUserId: 'user-1',
        source: 'bulk',
        previousStock: 0,
        newStock: 0,
      },
    ]);

    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('records create and import entries even when initial stock is 0', async () => {
    await recordInventoryAudit([
      {
        businessId: 'biz-1',
        productId: 'prod-1',
        productTitle: 'Camisa',
        actorUserId: 'user-1',
        source: 'create',
        previousStock: 0,
        newStock: 0,
      },
    ]);

    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(mockValues).toHaveBeenCalledWith([
      expect.objectContaining({
        source: 'create',
        previousStock: 0,
        newStock: 0,
        delta: 0,
      }),
    ]);
  });
});
