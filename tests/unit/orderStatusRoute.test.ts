import { POST } from '@/app/api/payment/order-status/route';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const {
  mockPaymentOrdersFindFirst,
  mockUpdate,
  mockSet,
  mockWhere,
  mockReturning,
  mockResolveSecretKey,
  mockGetCulqiOrder,
} = vi.hoisted(() => ({
  mockPaymentOrdersFindFirst: vi.fn(),
  mockUpdate: vi.fn(),
  mockSet: vi.fn(),
  mockWhere: vi.fn(),
  mockReturning: vi.fn(),
  mockResolveSecretKey: vi.fn(),
  mockGetCulqiOrder: vi.fn(),
}));

vi.mock('@/core/database/client', () => ({
  db: {
    query: { paymentOrders: { findFirst: mockPaymentOrdersFindFirst } },
    update: mockUpdate,
  },
}));

vi.mock('@/core/payments/culqiSecretKey', () => ({
  resolveCulqiSecretKey: mockResolveSecretKey,
}));

vi.mock('@/core/payments/culqiOrders', () => ({
  getCulqiOrder: mockGetCulqiOrder,
  isCulqiOrderPaid: (order: { state?: unknown; paid_at?: unknown }) =>
    order.state === 'paid' || (typeof order.paid_at === 'number' && order.paid_at > 0),
}));

const ORDER_ID = 'ord_culqi_abc123';
const BUSINESS_ID = '550e8400-e29b-41d4-a716-446655440000';

function request(orderId: string, ip: string, extraBody: Record<string, unknown> = {}) {
  return new Request('http://localhost/api/payment/order-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ culqiOrderId: orderId, ...extraBody }),
  });
}

describe('POST /api/payment/order-status', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockPaymentOrdersFindFirst.mockResolvedValue({
      id: 'po-1',
      businessId: BUSINESS_ID,
      paymentMethod: 'pago_efectivo',
    });
    mockResolveSecretKey.mockResolvedValue({ secretKey: 'sk_test_abc123', error: null });
    mockGetCulqiOrder.mockResolvedValue({ id: ORDER_ID, state: 'paid' });

    mockUpdate.mockReturnValue({ set: mockSet });
    mockSet.mockReturnValue({ where: mockWhere });
    mockWhere.mockReturnValue({ returning: mockReturning });
    mockReturning.mockResolvedValue([{ id: 'po-1' }]);

    vi.stubEnv('NODE_ENV', 'development');
  });

  test('returns a paid verification and persists the authoritative Culqi method', async () => {
    mockGetCulqiOrder.mockResolvedValue({
      id: ORDER_ID,
      state: 'paid',
      payment_method: 'billetera_movil',
    });

    const response = await POST(request(ORDER_ID, '203.0.113.10'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      status: 'paid',
      paid: true,
      paymentMethod: 'billetera_movil',
      message: expect.stringContaining('webhook'),
    });
    expect(mockGetCulqiOrder).toHaveBeenCalledWith(ORDER_ID, 'sk_test_abc123');
    expect(mockSet).toHaveBeenCalledWith({ paymentMethod: 'billetera_movil' });
  });

  test('ignores a client-supplied payment method', async () => {
    const response = await POST(
      request(ORDER_ID, '203.0.113.11', { paymentMethod: 'cuotealo', method: 'cuotealo' }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      paid: true,
      paymentMethod: 'pago_efectivo',
    });
    expect(mockSet).not.toHaveBeenCalled();
  });

  test('returns an honest pending state instead of claiming success', async () => {
    mockGetCulqiOrder.mockResolvedValue({ id: ORDER_ID, state: 'pending' });

    const response = await POST(request(ORDER_ID, '203.0.113.12'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      status: 'pending',
      paid: false,
      paymentMethod: 'pago_efectivo',
      message: expect.stringContaining('aún no aparece confirmado'),
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('does not read Culqi for an order that is not in this database', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(null);

    const response = await POST(request(ORDER_ID, '203.0.113.13'));

    expect(response.status).toBe(404);
    expect(mockGetCulqiOrder).not.toHaveBeenCalled();
  });

  test('rejects a malformed order id before any database or Culqi work', async () => {
    const response = await POST(request('../charges/chr_victim', '203.0.113.14'));

    expect(response.status).toBe(400);
    expect(mockPaymentOrdersFindFirst).not.toHaveBeenCalled();
    expect(mockGetCulqiOrder).not.toHaveBeenCalled();
  });

  test('rate-limits repeated checks from the same buyer', async () => {
    let lastResponse: Response | undefined;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      lastResponse = await POST(request(ORDER_ID, '203.0.113.15'));
    }

    expect(lastResponse?.status).toBe(429);
  });
});
