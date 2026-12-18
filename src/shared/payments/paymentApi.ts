/**
 * paymentApi.ts
 *
 * Shared typed API helpers for Culqi payment operations.
 * Replaces raw fetch() calls in usePaymentGateway.ts and elsewhere.
 */

// ─── Types ────────────────────────────────────────────────────────────────

export interface ChargePaymentParams {
  token?: string;
  culqiOrderId?: string;
  amount: number;
  currency?: string;
  email?: string;
  phone?: string | null;
  customerName?: string;
  businessId: string;
  productId: string;
  customerAuth?: {
    provider: string;
    authId: string;
    name?: string;
    email?: string;
    avatarUrl?: string | null;
  } | null;
  metadata?: Record<string, unknown>;
}

export interface ChargePaymentResponse {
  success: boolean;
  payment?: Record<string, unknown>;
  charge?: { id: string; status: string; [key: string]: unknown };
  error?: string;
  details?: string;
  [key: string]: unknown;
}

export interface CreateOrderParams {
  amount: number;
  currency?: string;
  email: string;
  phone?: string | null;
  customerName?: string;
  businessId: string;
  /** Public store slug used by guest checkout so the server derives the business. */
  slug?: string;
  productId?: string;
  description?: string;
  /** Validated cart snapshot forwarded to the create-order endpoint (R1/A1). */
  cartItems?: { id: string; quantity: number }[];
}

export interface CreateOrderResponse {
  success: boolean;
  culqiOrderId: string;
  paymentCode?: string | null;
  qrUrl?: string | null;
  expirationDate?: string;
  error?: string;
  details?: string;
  [key: string]: unknown;
}

export interface VerifyCulqiOrderStatusParams {
  culqiOrderId: string;
}

export interface VerifyCulqiOrderStatusResponse {
  success: boolean;
  status: string;
  paid: boolean;
  paymentMethod: string | null;
  message: string;
  error?: string;
  details?: string;
  [key: string]: unknown;
}

// ─── Helpers ──────────────────────────────────────────────────────────────

/**
 * Sends a POST request to `/api/payment/charge`.
 * Handles both order-based (culqiOrderId) and token-based charges.
 */
export async function chargePayment(params: ChargePaymentParams): Promise<ChargePaymentResponse> {
  const idempotencyKey = `charge-${params.token || params.culqiOrderId || crypto.randomUUID()}`;

  const response = await fetch('/api/payment/charge', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      ...(params.token ? { token: params.token } : {}),
      ...(params.culqiOrderId ? { culqiOrderId: params.culqiOrderId } : {}),
      amount: params.amount,
      currency: params.currency || 'PEN',
      email: params.email,
      phone: params.phone ?? undefined,
      ...(params.customerName ? { customerName: params.customerName } : {}),
      businessId: params.businessId,
      productId: params.productId,
      ...(params.customerAuth
        ? {
            customerAuth: {
              provider: params.customerAuth.provider,
              authId: params.customerAuth.authId,
              name: params.customerAuth.name,
              email: params.customerAuth.email,
              avatarUrl: params.customerAuth.avatarUrl,
            },
          }
        : {}),
      metadata: params.metadata || {},
    }),
  });

  const data: ChargePaymentResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.details || data.error || 'Error al procesar el pago');
  }

  return data;
}

/**
 * Sends a POST request to `/api/payment/create-order`.
 * Creates an async payment order (PagoEfectivo, Billetera Móvil, Cuotéalo).
 */
export async function createOrder(params: CreateOrderParams): Promise<CreateOrderResponse> {
  const idempotencyKey = `order-${crypto.randomUUID()}`;

  const response = await fetch('/api/payment/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      amount: params.amount,
      currency: params.currency || 'PEN',
      email: params.email,
      phone: params.phone ?? undefined,
      ...(params.customerName ? { customerName: params.customerName } : {}),
      businessId: params.businessId,
      ...(params.slug ? { slug: params.slug } : {}),
      ...(params.productId ? { productId: params.productId } : {}),
      ...(params.description ? { description: params.description } : {}),
      ...(params.cartItems !== undefined ? { cartItems: params.cartItems } : {}),
    }),
  });

  const data: CreateOrderResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.details || data.error || 'Error al crear la orden');
  }

  return data;
}

/**
 * Reads the authoritative state of an order-based Culqi payment.
 *
 * This is a verification helper, NOT a fulfillment trigger: the server only
 * mirrors the payment method Culqi reports and never claims success from a
 * stale local row.
 */
export async function verifyCulqiOrderStatus(
  params: VerifyCulqiOrderStatusParams,
): Promise<VerifyCulqiOrderStatusResponse> {
  const response = await fetch('/api/payment/order-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ culqiOrderId: params.culqiOrderId }),
  });

  const data: VerifyCulqiOrderStatusResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.details || data.error || 'No pudimos verificar el pago');
  }

  return data;
}
