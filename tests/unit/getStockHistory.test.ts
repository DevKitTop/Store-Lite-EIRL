import { getStockHistory } from '@/features/storage/actions/stockHistory';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireAccess, mockSelect } = vi.hoisted(() => ({
  mockRequireAccess: vi.fn(),
  mockSelect: vi.fn(),
}));

const mockFrom = vi.fn();
const mockWhere = vi.fn();
const mockOrderBy = vi.fn();
const mockLimit = vi.fn();

vi.mock('@/features/storage/actions/authz', () => ({
  requireAccess: mockRequireAccess,
}));

vi.mock('@/core/database/client', () => ({
  db: {
    select: mockSelect,
  },
}));

describe('getStockHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAccess.mockResolvedValue({ businessId: 'biz-1', userId: 'u-1', isOwner: true });

    mockSelect.mockReturnValue({ from: mockFrom });
    mockFrom.mockReturnValue({ where: mockWhere });
    mockWhere.mockReturnValue({ orderBy: mockOrderBy });
    mockOrderBy.mockReturnValue({ limit: mockLimit });
  });

  it('merges storage audit logs and sale stock movements sorted newest-first', async () => {
    const auditDate = new Date('2026-12-10T14:00:00Z');
    const saleDate = new Date('2026-12-10T15:00:00Z');

    // 1. audit logs query
    mockLimit.mockResolvedValueOnce([
      {
        id: 'aud-1',
        productId: 'prod-1',
        productTitle: 'Camisa',
        actorUserId: 'user-1',
        source: 'bulk',
        previousStock: 5,
        newStock: 20,
        delta: 15,
        createdAt: auditDate,
      },
    ]);
    // 2. sales stock_movements query
    mockLimit.mockResolvedValueOnce([
      {
        id: 'mov-1',
        sourceType: 'payments',
        items: [{ productId: 'prod-1', quantity: 2, applied: true }],
        outcome: 'fulfilled',
        createdAt: saleDate,
      },
    ]);
    // 3. profiles lookup for actorUserId (no orderBy)
    mockWhere.mockReturnValueOnce({ orderBy: mockOrderBy });
    mockWhere.mockReturnValueOnce({ orderBy: mockOrderBy });
    mockWhere.mockResolvedValueOnce([{ id: 'user-1', fullName: 'Ana Pérez', email: 'ana@x.com' }]);
    // 4. products lookup for sale productId (no orderBy)
    mockWhere.mockResolvedValueOnce([{ id: 'prod-1', title: 'Camisa' }]);
    // 5. productMedia lookup for page items (3rd orderBy call)
    mockOrderBy
      .mockReturnValueOnce({ limit: mockLimit })
      .mockReturnValueOnce({ limit: mockLimit })
      .mockResolvedValueOnce([{ productId: 'prod-1', mediaUrl: 'https://example.com/camisa.jpg' }]);

    const result = await getStockHistory('shop', { filter: 'all', page: 1, pageSize: 10 });

    expect(mockRequireAccess).toHaveBeenCalledWith('shop', 'products.view');
    expect(result.success).toBe(true);
    expect(result.total).toBe(2);
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      source: 'sale',
      productTitle: 'Camisa',
      productImage: 'https://example.com/camisa.jpg',
      delta: -2,
      actorLabel: 'Venta online',
    });
    expect(result.items[1]).toMatchObject({
      source: 'bulk',
      productTitle: 'Camisa',
      productImage: 'https://example.com/camisa.jpg',
      previousStock: 5,
      newStock: 20,
      delta: 15,
      actorLabel: 'Ana Pérez',
    });
  });

  it('filters by adjustments or sales when requested', async () => {
    const auditDate = new Date('2026-12-10T14:00:00Z');

    mockLimit.mockResolvedValueOnce([
      {
        id: 'aud-1',
        productId: 'prod-1',
        productTitle: 'Camisa',
        actorUserId: 'user-1',
        source: 'edit',
        previousStock: 10,
        newStock: 8,
        delta: -2,
        createdAt: auditDate,
      },
    ]);
    mockWhere.mockReturnValueOnce({ orderBy: mockOrderBy });
    mockWhere.mockResolvedValueOnce([{ id: 'user-1', fullName: 'Ana Pérez', email: 'ana@x.com' }]);
    mockOrderBy.mockReturnValueOnce({ limit: mockLimit }).mockResolvedValueOnce([]);

    const result = await getStockHistory('shop', { filter: 'adjustments' });

    expect(result.success).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].source).toBe('edit');
  });
});
