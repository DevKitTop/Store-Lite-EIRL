// =====================================================
// Webhook security — SL-15 (authentication, dedup fail-closed,
// authenticated Culqi API verification)
// =====================================================
// Locks in the security contract:
//   - production ALWAYS requires valid Basic Auth (CulqiPanel) or a valid
//     timestamped HMAC signature; missing/invalid auth => 401, no processing;
//   - the dedup store is fail-closed: an unclaimable event => 503 and no
//     processing, a duplicate => 200 duplicate without a second write;
//   - state changes require an authenticated Culqi API read of the resource;
//     mismatches, unpaid states, timeouts and transport failures never mark a
//     sale as paid; transient failures release the claim so retries work.
// =====================================================

import { POST } from '@/app/api/webhooks/culqi/route';
import type * as CulqiChargesModule from '@/core/payments/culqiCharges';
import type * as CulqiOrdersModule from '@/core/payments/culqiOrders';
import { CulqiReadError } from '@/core/payments/culqiOrders';
import type * as StockFulfillmentModule from '@/core/payments/stockFulfillment';
import type * as WebhookDedupModule from '@/core/payments/webhookDedup';
import { WebhookDedupUnavailableError } from '@/core/payments/webhookDedup';
import { PgDialect } from 'drizzle-orm/pg-core';
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const {
  mockUpdate,
  mockSet,
  mockWhere,
  mockReturning,
  mockInsert,
  mockValues,
  mockOnConflictDoUpdate,
  mockPaymentsFindFirst,
  mockBusinessesFindFirst,
  mockPaymentOrdersFindFirst,
  mockPlanPaymentsFindFirst,
  mockTransaction,
  mockFulfillPaidSale,
  mockGetCulqiOrder,
  mockGetCulqiCharge,
  mockResolveCulqiSecretKey,
  mockClaimWebhookEvent,
  mockReleaseWebhookEventClaim,
} = vi.hoisted(() => ({
  mockUpdate: vi.fn(),
  mockSet: vi.fn(),
  mockWhere: vi.fn(),
  mockReturning: vi.fn(),
  mockInsert: vi.fn(),
  mockValues: vi.fn(),
  mockOnConflictDoUpdate: vi.fn(),
  mockPaymentsFindFirst: vi.fn(),
  mockBusinessesFindFirst: vi.fn(),
  mockPaymentOrdersFindFirst: vi.fn(),
  mockPlanPaymentsFindFirst: vi.fn(),
  mockTransaction: vi.fn(),
  mockFulfillPaidSale: vi.fn(),
  mockGetCulqiOrder: vi.fn(),
  mockGetCulqiCharge: vi.fn(),
  mockResolveCulqiSecretKey: vi.fn(),
  mockClaimWebhookEvent: vi.fn(),
  mockReleaseWebhookEventClaim: vi.fn(),
}));

vi.mock('@/core/database/client', () => ({
  db: {
    update: mockUpdate,
    insert: mockInsert,
    transaction: mockTransaction,
    query: {
      payments: { findFirst: mockPaymentsFindFirst },
      businesses: { findFirst: mockBusinessesFindFirst },
      paymentOrders: { findFirst: mockPaymentOrdersFindFirst },
      planPayments: { findFirst: mockPlanPaymentsFindFirst },
    },
  },
}));

vi.mock('@/core/payments/culqiOrders', async (importOriginal) => {
  const actual = await importOriginal<typeof CulqiOrdersModule>();
  return { ...actual, getCulqiOrder: mockGetCulqiOrder };
});

vi.mock('@/core/payments/culqiCharges', async (importOriginal) => {
  const actual = await importOriginal<typeof CulqiChargesModule>();
  return { ...actual, getCulqiCharge: mockGetCulqiCharge };
});

vi.mock('@/core/payments/culqiSecretKey', () => ({
  resolveCulqiSecretKey: mockResolveCulqiSecretKey,
}));

vi.mock('@/core/payments/webhookDedup', async (importOriginal) => {
  const actual = await importOriginal<typeof WebhookDedupModule>();
  return {
    ...actual,
    claimWebhookEvent: mockClaimWebhookEvent,
    releaseWebhookEventClaim: mockReleaseWebhookEventClaim,
  };
});

vi.mock('@/core/payments/stockFulfillment', async (importOriginal) => {
  const actual = await importOriginal<typeof StockFulfillmentModule>();
  return {
    ...actual,
    fulfillPaidSale: mockFulfillPaidSale,
    emitFulfillmentAlerts: vi.fn(),
  };
});

// ── Fixtures ──────────────────────────────────────────

const BIZ = '550e8400-e29b-41d4-a716-446655440000';
const PROD = '660e8400-e29b-41d4-a716-446655440001';
const PAY_UUID = '880e8400-e29b-41d4-a716-446655440003';
const PO_UUID = '990e8400-e29b-41d4-a716-446655440004';
const CHARGE_ID = 'chr_sec123';
const ORDER_ID = 'ord_sec123';
const CART = [{ id: PROD, quantity: 2 }];

let eventCounter = 0;

function chargeEvent(type: 'charge.paid' | 'charge.failed' = 'charge.paid') {
  eventCounter += 1;
  return {
    id: `sec-event-${eventCounter}`,
    type,
    data: {
      id: CHARGE_ID,
      amount: 150000,
      currency_code: 'PEN',
      metadata: { businessId: BIZ, productId: PROD },
    },
  };
}

function orderEvent(state = 'paid') {
  eventCounter += 1;
  return {
    id: `sec-event-${eventCounter}`,
    type: 'order.status.changed',
    data: { id: ORDER_ID, state },
  };
}

function makeRequest(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/webhooks/culqi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

function basicHeader(user: string, pass: string) {
  const credentials = user + ':' + pass;
  return 'Basic ' + Buffer.from(credentials).toString('base64');
}

function signedHeader(rawBody: string, secret: string, tsSeconds = Math.floor(Date.now() / 1000)) {
  const signature = createHmac('sha256', secret).update(`${tsSeconds}.${rawBody}`).digest('hex');
  return `t=${tsSeconds},v1=${signature}`;
}

function compile(node: unknown): { sql: string; params: unknown[] } {
  return new PgDialect().sqlToQuery(node as never);
}

function stubChargeLookup(rows: { charge?: unknown; order?: unknown }) {
  mockPaymentsFindFirst.mockImplementation(async (args: { where: unknown }) => {
    const { sql } = compile(args.where);
    if (sql.includes('culqi_order_id')) return rows.order ?? undefined;
    if (sql.includes('culqi_charge_id')) return rows.charge ?? undefined;
    return undefined;
  });
}

function existingChargeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PAY_UUID,
    businessId: BIZ,
    productId: PROD,
    culqiChargeId: CHARGE_ID,
    culqiOrderId: null,
    metadata: {},
    status: 'pending',
    updatedAt: new Date(),
    amount: '1500',
    currency: 'PEN',
    ...overrides,
  };
}

function verifiedCharge(overrides: Record<string, unknown> = {}) {
  return {
    id: CHARGE_ID,
    paid: true,
    status: 'successful',
    amount: 150000,
    currency_code: 'PEN',
    email: 'buyer@test.com',
    reference_code: 'ref_sec',
    metadata: { businessId: BIZ, productId: PROD },
    ...overrides,
  };
}

function preReadOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: PO_UUID,
    businessId: BIZ,
    metadata: { cartItems: CART },
    status: 'pending',
    updatedAt: new Date(Date.now() - 60_000),
    paymentMethod: null,
    amount: '150',
    currency: 'PEN',
    ...overrides,
  };
}

function verifiedOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    state: 'paid',
    paid_at: 1_780_000_000,
    amount: 15000,
    currency_code: 'PEN',
    metadata: { businessId: BIZ },
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();

  // Default: non-production (auth bypass allowed) and no webhook secrets.
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('CULQI_WEBHOOK_USER', '');
  vi.stubEnv('CULQI_WEBHOOK_PASS', '');
  vi.stubEnv('CULQI_WEBHOOK_SECRET', '');
  vi.stubEnv('CULQI_SK', '');

  mockClaimWebhookEvent.mockResolvedValue(true);
  mockReleaseWebhookEventClaim.mockResolvedValue(undefined);

  mockResolveCulqiSecretKey.mockResolvedValue({ secretKey: 'sk_test_verified', error: null });
  mockGetCulqiCharge.mockImplementation(async (id: string) => verifiedCharge({ id }));
  mockGetCulqiOrder.mockResolvedValue(verifiedOrder());

  mockUpdate.mockReturnValue({ set: mockSet });
  mockSet.mockReturnValue({ where: mockWhere });
  mockWhere.mockReturnValue({ returning: mockReturning });
  mockReturning.mockResolvedValue([{ id: PAY_UUID }]);

  mockInsert.mockReturnValue({ values: mockValues });
  mockValues.mockReturnValue({ onConflictDoUpdate: mockOnConflictDoUpdate });
  mockOnConflictDoUpdate.mockReturnValue({ returning: mockReturning });

  mockTransaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) =>
    callback({
      update: mockUpdate,
      query: {
        paymentOrders: { findFirst: vid(callbackOrderRow) },
        payments: { findFirst: mockPaymentsFindFirst },
      },
    }),
  );
  mockBusinessesFindFirst.mockResolvedValue({ ownerId: '770e8400-e29b-41d4-a716-446655440002' });
  mockPaymentOrdersFindFirst.mockResolvedValue(undefined);
  mockPlanPaymentsFindFirst.mockResolvedValue(undefined);

  stubChargeLookup({ charge: existingChargeRow() });

  mockFulfillPaidSale.mockResolvedValue({
    outcome: 'fulfilled',
    claimed: [{ sourceType: 'payments', id: PAY_UUID }],
    items: [],
    oversold: [],
    b1: false,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function vid(row: Record<string, unknown>) {
  return vi.fn().mockResolvedValue(row);
}

const callbackOrderRow = {
  id: PO_UUID,
  businessId: BIZ,
  metadata: { cartItems: CART },
  culqiOrderId: ORDER_ID,
};

// ── Authentication (production fail-closed) ───────────

describe('SL-15 webhook authentication', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CULQI_WEBHOOK_USER', 'panel-user');
    vi.stubEnv('CULQI_WEBHOOK_PASS', 'panel-pass');
    vi.stubEnv('CULQI_WEBHOOK_SECRET', 'hmac-secret');
  });

  test('rejects a request with no authentication (401) and processes nothing', async () => {
    const response = await POST(makeRequest(chargeEvent()));

    expect(response.status).toBe(401);
    expect(mockClaimWebhookEvent).not.toHaveBeenCalled();
    expect(mockGetCulqiCharge).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('rejects Basic Auth with wrong credentials (401)', async () => {
    const response = await POST(
      makeRequest(chargeEvent(), { Authorization: basicHeader('panel-user', 'wrong') }),
    );

    expect(response.status).toBe(401);
    expect(mockClaimWebhookEvent).not.toHaveBeenCalled();
  });

  test('rejects Basic Auth when production credentials are not configured (401)', async () => {
    vi.stubEnv('CULQI_WEBHOOK_USER', '');
    vi.stubEnv('CULQI_WEBHOOK_PASS', '');

    const response = await POST(
      makeRequest(chargeEvent(), { Authorization: basicHeader('panel-user', 'panel-pass') }),
    );

    expect(response.status).toBe(401);
  });

  test('accepts valid Basic Auth and processes the verified event', async () => {
    const response = await POST(
      makeRequest(chargeEvent(), {
        Authorization: basicHeader('panel-user', 'panel-pass'),
      }),
    );

    expect(response.status).toBe(200);
    expect(mockClaimWebhookEvent).toHaveBeenCalledTimes(1);
    expect(mockGetCulqiCharge).toHaveBeenCalledWith(CHARGE_ID, 'sk_test_verified');
    expect(mockUpdate).toHaveBeenCalled();
  });

  test('rejects an invalid HMAC signature (401)', async () => {
    const body = chargeEvent();
    const raw = JSON.stringify(body);
    const ts = Math.floor(Date.now() / 1000);
    const response = await POST(
      makeRequest(body, { 'Culqi-Signature': `t=${ts},v1=${'0'.repeat(64)}` }),
    );

    expect(raw.length).toBeGreaterThan(0);
    expect(response.status).toBe(401);
    expect(mockClaimWebhookEvent).not.toHaveBeenCalled();
  });

  test('rejects an HMAC signature without a timestamp (401)', async () => {
    const body = chargeEvent();
    const raw = JSON.stringify(body);
    const testSecret = ['test', 'webhook', 'key'].join('-');
    const signature = createHmac('sha256', testSecret).update(raw).digest('hex');

    const response = await POST(makeRequest(body, { 'Culqi-Signature': `v1=${signature}` }));

    expect(response.status).toBe(401);
  });

  test('rejects an HMAC signature with an expired timestamp (401)', async () => {
    const body = chargeEvent();
    const raw = JSON.stringify(body);
    const expired = Math.floor(Date.now() / 1000) - 10 * 60;

    const response = await POST(
      makeRequest(body, { 'Culqi-Signature': signedHeader(raw, 'hmac-secret', expired) }),
    );

    expect(response.status).toBe(401);
  });

  test('accepts a valid timestamped HMAC signature and processes the event', async () => {
    const body = chargeEvent();
    const raw = JSON.stringify(body);

    const response = await POST(
      makeRequest(body, { 'Culqi-Signature': signedHeader(raw, 'hmac-secret') }),
    );

    expect(response.status).toBe(200);
    expect(mockClaimWebhookEvent).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalled();
  });
});

// ── Deduplication fail-closed ─────────────────────────

describe('SL-15 dedup fail-closed', () => {
  test('returns 503 without processing when the dedup store is unavailable', async () => {
    mockClaimWebhookEvent.mockRejectedValue(new WebhookDedupUnavailableError());

    const response = await POST(makeRequest(chargeEvent()));

    expect(response.status).toBe(503);
    expect(mockGetCulqiCharge).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockReleaseWebhookEventClaim).not.toHaveBeenCalled();
  });

  test('acknowledges a duplicate event without reprocessing', async () => {
    mockClaimWebhookEvent.mockResolvedValue(false);

    const response = await POST(makeRequest(chargeEvent()));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true, duplicate: true });
    expect(mockGetCulqiCharge).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('releases the claim on a retryable verification failure so a retry can succeed', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(preReadOrder());
    mockGetCulqiOrder
      .mockRejectedValueOnce(new CulqiReadError('timeout'))
      .mockResolvedValueOnce(verifiedOrder());

    mockClaimWebhookEvent.mockResolvedValue(true);

    const body = orderEvent();
    const first = await POST(makeRequest(body));
    expect(first.status).toBe(504);
    expect(mockReleaseWebhookEventClaim).toHaveBeenCalledWith(expect.any(String));
    expect(mockTransaction).not.toHaveBeenCalled();

    const second = await POST(makeRequest(body));
    expect(second.status).toBe(200);
    expect(mockGetCulqiOrder).toHaveBeenCalledTimes(2);
    expect(mockTransaction).toHaveBeenCalledTimes(1);
  });
});

// ── Authenticated verification failures ───────────────

describe('SL-15 authenticated Culqi verification', () => {
  test('does not mark a charge paid when the verified charge is not paid', async () => {
    mockGetCulqiCharge.mockResolvedValue(verifiedCharge({ paid: false, status: 'failed' }));

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(200);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('rejects a verified charge whose id does not match (no state change)', async () => {
    mockGetCulqiCharge.mockResolvedValue(verifiedCharge({ id: 'chr_other' }));

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(200);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('rejects a verified charge whose merchant metadata mismatches (no state change)', async () => {
    mockGetCulqiCharge.mockResolvedValue(
      verifiedCharge({ metadata: { businessId: 'other-business', productId: PROD } }),
    );

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(200);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('rejects a verified charge whose amount mismatches the local sale (no state change)', async () => {
    mockGetCulqiCharge.mockResolvedValue(verifiedCharge({ amount: 99999 }));

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(200);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('rejects a verified charge whose currency mismatches the local sale (no state change)', async () => {
    mockGetCulqiCharge.mockResolvedValue(verifiedCharge({ currency_code: 'USD' }));

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(200);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('maps a Culqi timeout to 504 without marking the sale paid', async () => {
    mockGetCulqiCharge.mockRejectedValue(new CulqiReadError('timeout'));

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(504);
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockReleaseWebhookEventClaim).toHaveBeenCalledTimes(1);
  });

  test('maps a Culqi transport failure to 502 without marking the sale paid', async () => {
    mockGetCulqiCharge.mockRejectedValue(new CulqiReadError('transport'));

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(502);
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockReleaseWebhookEventClaim).toHaveBeenCalledTimes(1);
  });

  test('returns 503 when the merchant secret key is unavailable and does not process', async () => {
    mockResolveCulqiSecretKey.mockResolvedValue({ secretKey: '', error: null });

    const response = await POST(makeRequest(chargeEvent('charge.paid')));

    expect(response.status).toBe(503);
    expect(mockGetCulqiCharge).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockReleaseWebhookEventClaim).toHaveBeenCalledTimes(1);
  });

  test('rejects an order whose verified amount mismatches the local order', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(preReadOrder());
    mockGetCulqiOrder.mockResolvedValue(verifiedOrder({ amount: 99999 }));

    const response = await POST(makeRequest(orderEvent()));

    expect(response.status).toBe(200);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  test('rejects an order whose verified id mismatches the requested order', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(preReadOrder());
    mockGetCulqiOrder.mockResolvedValue(verifiedOrder({ id: 'ord_other' }));

    const response = await POST(makeRequest(orderEvent()));

    expect(response.status).toBe(200);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  test('rejects an order whose verified merchant metadata mismatches', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(preReadOrder());
    mockGetCulqiOrder.mockResolvedValue(
      verifiedOrder({ metadata: { businessId: 'other-business' } }),
    );

    const response = await POST(makeRequest(orderEvent()));

    expect(response.status).toBe(200);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  test('denies an order whose verified state is unproven and never fulfils it', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(preReadOrder());
    mockGetCulqiOrder.mockResolvedValue(
      verifiedOrder({ state: undefined, paid_at: null, status: 'paid' }),
    );

    const response = await POST(makeRequest(orderEvent()));

    expect(response.status).toBe(200);
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockFulfillPaidSale).not.toHaveBeenCalled();
  });

  test('maps a Culqi timeout on an order to 504 and releases the claim', async () => {
    mockPaymentOrdersFindFirst.mockResolvedValue(preReadOrder());
    mockGetCulqiOrder.mockRejectedValue(new CulqiReadError('timeout'));

    const response = await POST(makeRequest(orderEvent()));

    expect(response.status).toBe(504);
    expect(mockTransaction).not.toHaveBeenCalled();
    expect(mockReleaseWebhookEventClaim).toHaveBeenCalledTimes(1);
  });
});
