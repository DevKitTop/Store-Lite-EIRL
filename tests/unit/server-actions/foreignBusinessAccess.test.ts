// =====================================================
// Foreign business-ID access guard tests (SL-02.2)
// =====================================================
// Proves that an authenticated seller cannot read another seller's business
// settings/actions by passing a foreign `businessId` to server actions that
// take an ID directly. These tests exercise the real `requireAccessOnId`
// guard (auth/session + ownership/membership checked server-side) and assert
// the target business data queries never run for a non-member.
// =====================================================

import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetUser,
  mockExecute,
  mockSelect,
  mockBusinessesFindFirst,
  mockProductsFindMany,
  mockProductsFindFirst,
  mockProductMediaFindMany,
  mockProductCategoriesFindFirst,
  mockPaymentsFindFirst,
  mockTeamMembersFindFirst,
  mockTeamMembersFindMany,
  mockTeamRolesFindFirst,
  mockBusinessSettingsFindFirst,
  mockHasLockingPayments,
} = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockExecute: vi.fn(),
  mockSelect: vi.fn(),
  mockBusinessesFindFirst: vi.fn(),
  mockProductsFindMany: vi.fn(),
  mockProductsFindFirst: vi.fn(),
  mockProductMediaFindMany: vi.fn(),
  mockProductCategoriesFindFirst: vi.fn(),
  mockPaymentsFindFirst: vi.fn(),
  mockTeamMembersFindFirst: vi.fn(),
  mockTeamMembersFindMany: vi.fn(),
  mockTeamRolesFindFirst: vi.fn(),
  mockBusinessSettingsFindFirst: vi.fn(),
  mockHasLockingPayments: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
  })),
}));

vi.mock('@/core/database/client', () => ({
  db: {
    query: {
      businesses: { findFirst: mockBusinessesFindFirst },
      products: { findMany: mockProductsFindMany, findFirst: mockProductsFindFirst },
      productMedia: { findMany: mockProductMediaFindMany },
      productCategories: { findFirst: mockProductCategoriesFindFirst },
      payments: { findFirst: mockPaymentsFindFirst },
      businessTeamMembers: {
        findFirst: mockTeamMembersFindFirst,
        findMany: mockTeamMembersFindMany,
      },
      businessTeamRoles: { findFirst: mockTeamRolesFindFirst },
      businessSettings: { findFirst: mockBusinessSettingsFindFirst },
    },
    execute: mockExecute,
    select: mockSelect,
  },
}));

vi.mock('@/config/env', () => ({
  env: {
    supabaseUrl: 'https://mock.supabase.co',
    supabaseAnonKey: 'mock-anon-key',
    supabaseServiceRoleKey: 'mock-service-role-key',
  },
}));

vi.mock('@/core/orders/paymentGuards', () => ({
  FROZEN_FIELD_MESSAGE: 'Frozen',
  hasLockingPayments: mockHasLockingPayments,
}));

vi.mock('@/features/feedback/email', () => ({
  notifyAdminNewTicket: vi.fn(),
  notifyUserResponse: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: vi.fn(), set: vi.fn() })),
}));

const FOREIGN_BUSINESS_ID = 'foreign-business-999';
const ATTACKER_ID = 'attacker-user-1';

const { getProductStats, getBusinessResults, getBusinessTeam, getProductsForExport } =
  await import('@/features/business/actions/businessActions');
const { getBusinessLockState } = await import('@/app/actions/business');
const { getFeedbackPriority } = await import('@/features/feedback/actions');
const { checkCulqiReadiness } = await import('@/features/settings/actions/culqiReadiness');

function authenticateAs(userId: string | null) {
  mockGetUser.mockResolvedValue(
    userId
      ? { data: { user: { id: userId } }, error: null }
      : { data: { user: null }, error: null },
  );
}

function setupNonMember() {
  authenticateAs(ATTACKER_ID);
  mockBusinessesFindFirst.mockResolvedValue({ id: FOREIGN_BUSINESS_ID });
  // public.is_business_owner(...) returns false for the attacker.
  mockExecute.mockResolvedValue([{ is_owner: false }]);
  // No membership row for the attacker in the foreign business.
  mockTeamMembersFindFirst.mockResolvedValue(undefined);
  mockTeamRolesFindFirst.mockResolvedValue(undefined);
}

function assertNoBusinessDataRead() {
  expect(mockSelect).not.toHaveBeenCalled();
  expect(mockProductsFindMany).not.toHaveBeenCalled();
  expect(mockProductsFindFirst).not.toHaveBeenCalled();
  expect(mockProductMediaFindMany).not.toHaveBeenCalled();
  expect(mockProductCategoriesFindFirst).not.toHaveBeenCalled();
  expect(mockPaymentsFindFirst).not.toHaveBeenCalled();
  expect(mockTeamMembersFindMany).not.toHaveBeenCalled();
  expect(mockBusinessSettingsFindFirst).not.toHaveBeenCalled();
  expect(mockHasLockingPayments).not.toHaveBeenCalled();
}

describe('foreign business-ID access guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelect.mockReturnValue({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ count: 0 }]),
    });
  });

  it('getProductStats denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(getProductStats(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    expect(mockBusinessesFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.anything() }),
    );
    assertNoBusinessDataRead();
  });

  it('getBusinessResults denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(getBusinessResults(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('getBusinessTeam denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(getBusinessTeam(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('getBusinessTeam denies a member lacking team.manage permission', async () => {
    setupNonMember();
    mockTeamMembersFindFirst.mockResolvedValue({ role: 'member', customPermissions: null });

    await expect(getBusinessTeam(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('getProductsForExport denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(getProductsForExport(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('getBusinessLockState denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(getBusinessLockState(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('getFeedbackPriority denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(getFeedbackPriority(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('checkCulqiReadiness denies a non-member foreign business ID', async () => {
    setupNonMember();

    await expect(checkCulqiReadiness(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('checkCulqiReadiness denies a member lacking plan.view permission', async () => {
    setupNonMember();
    mockTeamMembersFindFirst.mockResolvedValue({ role: 'member', customPermissions: null });

    await expect(checkCulqiReadiness(FOREIGN_BUSINESS_ID)).rejects.toThrow(
      'No tienes permiso para realizar esta acción',
    );
    assertNoBusinessDataRead();
  });

  it('requires authentication before touching the foreign business', async () => {
    authenticateAs(null);

    await expect(
      (async () => {
        const { getProductStats: fn } = await import('@/features/business/actions/businessActions');
        return fn(FOREIGN_BUSINESS_ID);
      })(),
    ).rejects.toThrow('No autorizado');

    expect(mockBusinessesFindFirst).not.toHaveBeenCalled();
    assertNoBusinessDataRead();
  });

  it('still allows the legitimate owner to export products', async () => {
    authenticateAs('owner-user-1');
    mockBusinessesFindFirst.mockResolvedValue({ id: FOREIGN_BUSINESS_ID });
    mockExecute.mockResolvedValue([{ is_owner: true }]);
    mockProductsFindMany.mockResolvedValue([]);

    const result = await getProductsForExport(FOREIGN_BUSINESS_ID);

    expect(result).toEqual({ products: [], categorySummary: [] });
    expect(mockProductsFindMany).toHaveBeenCalled();
  });
});
