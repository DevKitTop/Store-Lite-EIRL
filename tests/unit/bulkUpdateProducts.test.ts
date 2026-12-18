import { bulkUpdateProducts } from '@/features/storage/actions/bulkProducts';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const {
  mockRequireAccess,
  mockGetEntitlements,
  mockSelect,
  mockUpdate,
  mockFindCategory,
  mockRevalidatePath,
  mockRecordInventoryAudit,
} = vi.hoisted(() => ({
  mockRequireAccess: vi.fn(),
  mockGetEntitlements: vi.fn(),
  mockSelect: vi.fn(),
  mockUpdate: vi.fn(),
  mockFindCategory: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockRecordInventoryAudit: vi.fn(),
}));

const mockSelectFrom = vi.fn();
const mockSelectWhere = vi.fn();
const mockUpdateSet = vi.fn();
const mockUpdateWhere = vi.fn();
const mockUpdateReturning = vi.fn();

vi.mock('@/features/storage/actions/authz', () => ({
  requireAccess: mockRequireAccess,
}));

vi.mock('@/core/entitlements', () => ({
  getBusinessEntitlements: mockGetEntitlements,
}));

vi.mock('@/core/database/client', () => ({
  db: {
    select: mockSelect,
    update: mockUpdate,
    query: {
      productCategories: {
        findFirst: mockFindCategory,
      },
    },
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock('@/features/storage/actions/inventoryAudit', () => ({
  recordInventoryAudit: mockRecordInventoryAudit,
}));

const BASE_ENTITLEMENTS = {
  plan: 'lite_pago' as const,
  isActive: true,
  hasPaymentGateway: true,
  isPaymentConfigured: true,
  maxProducts: 10,
  maxCategories: 7,
  canImportProducts: true,
  canCustomizeStorefront: true,
  chatEnabled: true,
  dashboardEnabled: true,
  seoEnabled: true,
  canUseAIAssistant: true,
  maxTeamMembers: 3,
  culqiPublicKey: undefined as string | undefined,
  planEndDate: null as string | null,
};

describe('bulkUpdateProducts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAccess.mockResolvedValue({ businessId: 'biz-1', userId: 'user-1', isOwner: true });
    mockGetEntitlements.mockResolvedValue(BASE_ENTITLEMENTS);

    mockSelect.mockReturnValue({ from: mockSelectFrom });
    mockSelectFrom.mockReturnValue({ where: mockSelectWhere });

    mockUpdate.mockReturnValue({ set: mockUpdateSet });
    mockUpdateSet.mockReturnValue({ where: mockUpdateWhere });
    mockUpdateWhere.mockReturnValue({ returning: mockUpdateReturning });
  });

  test('rejects empty productIds', async () => {
    const result = await bulkUpdateProducts('shop', [], { type: 'status', status: 'NO ACTIVO' });

    expect(result.success).toBe(false);
    expect(mockRequireAccess).not.toHaveBeenCalled();
  });

  test('rejects negative or non-integer stock', async () => {
    const negResult = await bulkUpdateProducts('shop', ['p-1'], { type: 'stock', stock: -1 });
    const floatResult = await bulkUpdateProducts('shop', ['p-1'], { type: 'stock', stock: 2.5 });

    expect(negResult.success).toBe(false);
    expect(floatResult.success).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('requires products.edit permission and updates stock for matching business products', async () => {
    mockSelectWhere.mockResolvedValueOnce([
      { id: 'p-1', title: 'Camisa', stock: 5 },
      { id: 'p-2', title: 'Pantalón', stock: 12 },
    ]);
    mockUpdateReturning.mockResolvedValue([{ id: 'p-1' }, { id: 'p-2' }]);

    const result = await bulkUpdateProducts('shop', ['p-1', 'p-2', 'p-1'], {
      type: 'stock',
      stock: 0,
    });

    expect(mockRequireAccess).toHaveBeenCalledWith('shop', 'products.edit');
    expect(mockUpdateSet).toHaveBeenCalledWith(expect.objectContaining({ stock: 0 }));
    expect(mockRecordInventoryAudit).toHaveBeenCalledWith([
      expect.objectContaining({
        productId: 'p-1',
        source: 'bulk',
        previousStock: 5,
        newStock: 0,
      }),
      expect.objectContaining({
        productId: 'p-2',
        source: 'bulk',
        previousStock: 12,
        newStock: 0,
      }),
    ]);
    expect(mockRevalidatePath).toHaveBeenCalledWith('/shop');
    expect(mockRevalidatePath).toHaveBeenCalledWith('/shop/storage');
    expect(result).toEqual({ success: true, updatedIds: ['p-1', 'p-2'] });
  });

  test('blocks bulk activation when newly activated products exceed plan maxProducts', async () => {
    mockGetEntitlements.mockResolvedValue({ ...BASE_ENTITLEMENTS, maxProducts: 5 });
    mockSelectWhere
      .mockResolvedValueOnce([{ count: 4 }]) // currently active in business
      .mockResolvedValueOnce([{ count: 2 }]); // inactive among selected

    const result = await bulkUpdateProducts('shop', ['p-1', 'p-2'], {
      type: 'status',
      status: 'ACTIVO',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('5');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('allows bulk activation within plan limit', async () => {
    mockGetEntitlements.mockResolvedValue({ ...BASE_ENTITLEMENTS, maxProducts: 10 });
    mockSelectWhere.mockResolvedValueOnce([{ count: 4 }]).mockResolvedValueOnce([{ count: 2 }]);
    mockUpdateReturning.mockResolvedValue([{ id: 'p-1' }, { id: 'p-2' }]);

    const result = await bulkUpdateProducts('shop', ['p-1', 'p-2'], {
      type: 'status',
      status: 'ACTIVO',
    });

    expect(mockUpdateSet).toHaveBeenCalledWith(expect.objectContaining({ isAvailable: true }));
    expect(result).toEqual({ success: true, updatedIds: ['p-1', 'p-2'] });
  });

  test('updates categoryId from business category name or clears it when null', async () => {
    mockFindCategory.mockResolvedValue({ id: 'cat-1' });
    mockUpdateReturning.mockResolvedValue([{ id: 'p-1' }]);

    const withCat = await bulkUpdateProducts('shop', ['p-1'], {
      type: 'category',
      categoryName: 'Ropa',
    });
    expect(mockUpdateSet).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'cat-1' }));
    expect(withCat).toEqual({ success: true, updatedIds: ['p-1'] });

    const clearCat = await bulkUpdateProducts('shop', ['p-1'], {
      type: 'category',
      categoryName: null,
    });
    expect(mockUpdateSet).toHaveBeenCalledWith(expect.objectContaining({ categoryId: null }));
    expect(clearCat).toEqual({ success: true, updatedIds: ['p-1'] });
  });

  test('returns error when target category does not belong to business', async () => {
    mockFindCategory.mockResolvedValue(null);

    const result = await bulkUpdateProducts('shop', ['p-1'], {
      type: 'category',
      categoryName: 'Inexistente',
    });

    expect(result.success).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
