import { getSellerExportReport } from '@/features/storage/actions/exportReport';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireAccess, mockSelect } = vi.hoisted(() => ({
  mockRequireAccess: vi.fn(),
  mockSelect: vi.fn(),
}));

const mockFrom = vi.fn();
const mockWhere = vi.fn();

vi.mock('@/features/storage/actions/authz', () => ({
  requireAccess: mockRequireAccess,
}));

vi.mock('@/core/database/client', () => ({
  db: {
    select: mockSelect,
  },
}));

describe('getSellerExportReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAccess.mockResolvedValue({ businessId: 'biz-1', userId: 'u-1', isOwner: true });
    mockSelect.mockReturnValue({ from: mockFrom });
    mockFrom.mockReturnValue({ where: mockWhere });
  });

  it('aggregates sales by date, category, top selling, least selling, and new products', async () => {
    mockWhere
      .mockResolvedValueOnce([
        {
          id: 'p-1',
          title: 'Camisa',
          categoryId: 'cat-1',
          stock: 10,
          price: '50',
          isAvailable: true,
          createdAt: new Date('2026-12-01T10:00:00Z'),
        },
        {
          id: 'p-2',
          title: 'Pantalón',
          categoryId: 'cat-1',
          stock: 3,
          price: '80',
          isAvailable: true,
          createdAt: new Date('2026-12-09T10:00:00Z'),
        },
        {
          id: 'p-3',
          title: 'Gorra',
          categoryId: null,
          stock: 15,
          price: '30',
          isAvailable: true,
          createdAt: new Date('2026-12-10T10:00:00Z'),
        },
      ])
      .mockResolvedValueOnce([
        {
          items: [
            { productId: 'p-1', quantity: 4, applied: true },
            { productId: 'p-2', quantity: 1, applied: true },
          ],
          createdAt: new Date('2026-12-08T15:00:00Z'),
        },
        {
          items: [{ productId: 'p-1', quantity: 2, applied: true }],
          createdAt: new Date('2026-12-10T12:00:00Z'),
        },
      ])
      .mockResolvedValueOnce([{ id: 'cat-1', name: 'Ropa' }]);

    const result = await getSellerExportReport('shop', {
      startDate: '2026-12-01',
      endDate: '2026-12-10',
    });

    expect(mockRequireAccess).toHaveBeenCalledWith('shop', 'products.view');
    expect(result.success).toBe(true);
    expect(result.report?.summary).toEqual({
      totalProducts: 3,
      activeProducts: 3,
      totalStock: 28,
      totalUnitsSold: 7,
      totalSalesEvents: 2,
    });
    expect(result.report?.salesByDate).toEqual([
      { date: '2026-12-08', unitsSold: 5, salesCount: 1 },
      { date: '2026-12-10', unitsSold: 2, salesCount: 1 },
    ]);
    expect(result.report?.salesByCategory).toEqual([{ category: 'Ropa', unitsSold: 7 }]);
    expect(result.report?.topSelling[0]).toMatchObject({
      productId: 'p-1',
      title: 'Camisa',
      unitsSold: 6,
    });
    expect(result.report?.leastSelling[0]).toMatchObject({
      productId: 'p-3',
      title: 'Gorra',
      unitsSold: 0,
    });
    expect(result.report?.newProducts[0]).toMatchObject({
      productId: 'p-3',
      title: 'Gorra',
    });
  });

  it('returns error result when access check fails', async () => {
    mockRequireAccess.mockRejectedValueOnce(new Error('No autorizado'));

    const result = await getSellerExportReport('shop');

    expect(result.success).toBe(false);
    expect(result.error).toContain('No autorizado');
  });
});
