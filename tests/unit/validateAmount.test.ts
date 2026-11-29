// =====================================================
// validateAmount — unit tests
// =====================================================
// Verifies the authoritative server-side price computation
// for the amount revalidation (fix-price-tampering).
// =====================================================

import { validateAmount } from '@/features/billing/validateAmount';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// ── Mocks ────────────────────────────────────────────
const { mockSelect, mockFrom, mockWhere } = vi.hoisted(() => {
  const mockSelect = vi.fn();
  const mockFrom = vi.fn();
  const mockWhere = vi.fn();

  return { mockSelect, mockFrom, mockWhere };
});

mockFrom.mockReturnValue({ where: mockWhere });
mockSelect.mockReturnValue({ from: mockFrom });

vi.mock('@/core/database/client', () => ({
  db: {
    select: mockSelect,
  },
}));

// ── Helpers ──────────────────────────────────────────

function productRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '660e8400-e29b-41d4-a716-446655440001',
    price: '50.00',
    secondPrice: null,
    ...overrides,
  };
}

// ── Suite ────────────────────────────────────────────

describe('validateAmount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockReturnValue({ where: mockWhere });
    mockSelect.mockReturnValue({ from: mockFrom });
  });

  // Scenario 1 — single product, no sale price, amounts match
  test('valid single product (no secondPrice) matches client amount', async () => {
    mockWhere.mockResolvedValue([productRow()]);

    const result = await validateAmount({
      productId: '660e8400-e29b-41d4-a716-446655440001',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 5000, // 50.00 * 100
    });

    expect(result).toEqual({ ok: true, serverAmount: 5000 });
  });

  // Scenario 2 — single product WITH secondPrice (sale price)
  test('uses secondPrice when present', async () => {
    mockWhere.mockResolvedValue([productRow({ price: '80.00', secondPrice: '50.00' })]);

    const result = await validateAmount({
      productId: '660e8400-e29b-41d4-a716-446655440001',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 5000, // 50.00 * 100
    });

    expect(result).toEqual({ ok: true, serverAmount: 5000 });
  });

  // Scenario 3 — decimal price is rounded to integer cents, matching checkout
  test('accepts a two-decimal price rounded to integer cents', async () => {
    mockWhere.mockResolvedValue([productRow({ price: '19.99', secondPrice: null })]);

    const result = await validateAmount({
      productId: '660e8400-e29b-41d4-a716-446655440001',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 1999, // Math.round(19.99 * 100)
    });

    expect(result).toEqual({ ok: true, serverAmount: 1999 });
  });

  // Scenario 4 — cart with multiple items, sum computed correctly
  test('computes cart total across multiple items', async () => {
    mockWhere.mockResolvedValue([
      productRow({ id: 'prod-A', price: '30.00', secondPrice: null }),
      productRow({ id: 'prod-B', price: '25.00', secondPrice: '20.00' }),
    ]);

    const result = await validateAmount({
      productId: 'prod-A',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 8000, // (30*2 + 20*1) * 100
      cartItems: [
        { id: 'prod-A', quantity: 2 },
        { id: 'prod-B', quantity: 1 },
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.serverAmount).toBe(8000);
  });

  // Scenario 5 — amount mismatch (tampering detected)
  test('returns ok:false when client amount mismatches server amount', async () => {
    mockWhere.mockResolvedValue([productRow({ price: '50.00', secondPrice: null })]);

    const result = await validateAmount({
      productId: '660e8400-e29b-41d4-a716-446655440001',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 1000, // tampered lower amount
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe('El monto no coincide con el precio del producto');
  });

  // Scenario 6 — product not found
  test('returns ok:false when product not found', async () => {
    mockWhere.mockResolvedValue([]);

    const result = await validateAmount({
      productId: 'does-not-exist',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 5000,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe('Producto no encontrado');
  });

  // Scenario 7 — zero price (defensive check)
  test('returns ok:false when price is zero or negative', async () => {
    mockWhere.mockResolvedValue([
      productRow({ id: 'prod-zero', price: '0.00', secondPrice: null }),
    ]);

    const result = await validateAmount({
      productId: 'prod-zero',
      businessId: '550e8400-e29b-41d4-a716-446655440000',
      clientAmount: 0,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toBe('Precio de producto inválido');
  });

  // Integer-cent reconciliation — strengthens the decimal-price regression
  describe('integer-cent reconciliation', () => {
    test('rejects one-cent tampering for a decimal price', async () => {
      mockWhere.mockResolvedValue([productRow({ price: '19.99', secondPrice: null })]);

      const underpay = await validateAmount({
        productId: '660e8400-e29b-41d4-a716-446655440001',
        businessId: '550e8400-e29b-41d4-a716-446655440000',
        clientAmount: 1998,
      });
      const overpay = await validateAmount({
        productId: '660e8400-e29b-41d4-a716-446655440001',
        businessId: '550e8400-e29b-41d4-a716-446655440000',
        clientAmount: 2000,
      });

      expect(underpay).toEqual({
        ok: false,
        error: 'El monto no coincide con el precio del producto',
      });
      expect(overpay).toEqual({
        ok: false,
        error: 'El monto no coincide con el precio del producto',
      });
    });

    test('sums rounded line cents across multiple decimal lines', async () => {
      mockWhere.mockResolvedValue([
        productRow({ id: 'prod-A', price: '19.99', secondPrice: null }),
        productRow({ id: 'prod-B', price: '19.99', secondPrice: null }),
      ]);

      const cartItems = [
        { id: 'prod-A', quantity: 1 },
        { id: 'prod-B', quantity: 1 },
      ];
      const exact = await validateAmount({
        productId: 'prod-A',
        businessId: '550e8400-e29b-41d4-a716-446655440000',
        clientAmount: 3998,
        cartItems,
      });
      const tampered = await validateAmount({
        productId: 'prod-A',
        businessId: '550e8400-e29b-41d4-a716-446655440000',
        clientAmount: 3999,
        cartItems,
      });

      expect(exact).toEqual({ ok: true, serverAmount: 3998 });
      expect(tampered.ok).toBe(false);
    });

    test('uses rounded secondPrice and rejects a one-cent overpayment', async () => {
      mockWhere.mockResolvedValue([productRow({ price: '99.99', secondPrice: '19.99' })]);

      const exact = await validateAmount({
        productId: '660e8400-e29b-41d4-a716-446655440001',
        businessId: '550e8400-e29b-41d4-a716-446655440000',
        clientAmount: 1999,
      });
      const overpay = await validateAmount({
        productId: '660e8400-e29b-41d4-a716-446655440001',
        businessId: '550e8400-e29b-41d4-a716-446655440000',
        clientAmount: 2000,
      });

      expect(exact).toEqual({ ok: true, serverAmount: 1999 });
      expect(overpay.ok).toBe(false);
    });
  });
});
