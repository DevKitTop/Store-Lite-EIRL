import { NextResponse } from 'next/server';

import { db } from '@/core/database/client';
import { paymentOrders } from '@/core/database/schema';
import { getCulqiOrder, isCulqiOrderPaid } from '@/core/payments/culqiOrders';
import {
  resolveCulqiOrderPaymentMethod,
  type CulqiOrderPaymentMethod,
} from '@/core/payments/culqiOrderPaymentMethod';
import { resolveCulqiSecretKey } from '@/core/payments/culqiSecretKey';
import { checkRateLimitAsync, getClientIdentifierFromHeaders } from '@/lib/rateLimit';
import { and, eq } from 'drizzle-orm';

const ORDER_ID_PATTERN = /^ord_\w{6,64}$/;
const ORDER_STATUS_RATE_LIMIT = { windowMs: 60_000, maxRequests: 10 } as const;

const PAID_MESSAGE =
  'Pago confirmado. La confirmación y el ticket llegarán por correo vía webhook.';
const PENDING_MESSAGE =
  'El pago aún no aparece confirmado en Culqi. Vuelve a intentar en unos minutos.';

type CulqiOrderRead = Awaited<ReturnType<typeof getCulqiOrder>>;

interface OrderIdentity {
  id: string;
  businessId: string;
  paymentMethod: unknown;
}

function parseOrderId(body: unknown): string | null {
  const culqiOrderId = (body as { culqiOrderId?: unknown } | null)?.culqiOrderId;
  if (typeof culqiOrderId !== 'string' || !ORDER_ID_PATTERN.test(culqiOrderId)) return null;
  return culqiOrderId;
}

async function readCulqiOrder(
  culqiOrderId: string,
  secretKey: string,
): Promise<{ ok: true; order: CulqiOrderRead } | { ok: false }> {
  try {
    return { ok: true, order: await getCulqiOrder(culqiOrderId, secretKey) };
  } catch {
    return { ok: false };
  }
}

function resolveStatus(culqiOrder: CulqiOrderRead): { status: string; paid: boolean } {
  const paid = culqiOrder ? isCulqiOrderPaid(culqiOrder) : false;
  const reported = culqiOrder as Record<string, unknown> | null;
  const reportedState =
    reported && typeof reported.state === 'string' && reported.state.length > 0
      ? reported.state
      : null;

  return { paid, status: paid ? 'paid' : (reportedState ?? 'pending') };
}

async function mirrorAuthoritativeMethod(
  orderRow: OrderIdentity,
  authoritativeMethod: CulqiOrderPaymentMethod | null,
  storedMethod: CulqiOrderPaymentMethod | null,
): Promise<void> {
  // A method correction never changes the timestamp or the status: fulfillment
  // stays owned by the verified webhook.
  if (!authoritativeMethod || authoritativeMethod === storedMethod) return;

  await db
    .update(paymentOrders)
    .set({ paymentMethod: authoritativeMethod })
    .where(
      and(
        eq(paymentOrders.id, orderRow.id),
        eq(paymentOrders.businessId, orderRow.businessId),
      ),
    )
    .returning({ id: paymentOrders.id });
}

/**
 * Public, read-mostly verification for order-based payments.
 *
 * The business is ALWAYS derived from the local `payment_orders` row: a buyer
 * can submit only the Culqi order id, never a tenant id or the authoritative
 * payment method. The webhook remains the fulfillment authority; this route
 * only mirrors the method Culqi reports so the UI can stop claiming success
 * from the mere fact that instructions were displayed.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Cuerpo inválido' }, { status: 400 });
  }

  const culqiOrderId = parseOrderId(body);
  if (!culqiOrderId) {
    return NextResponse.json(
      { success: false, error: 'ID de orden inválido' },
      { status: 400 },
    );
  }

  const clientIp = getClientIdentifierFromHeaders(request.headers);
  const rateLimit = await checkRateLimitAsync(
    `order-status:${clientIp}`,
    ORDER_STATUS_RATE_LIMIT,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Demasiadas verificaciones. Esperá un minuto.' },
      { status: 429 },
    );
  }

  const orderRow = await db.query.paymentOrders.findFirst({
    where: eq(paymentOrders.culqiOrderId, culqiOrderId),
    columns: {
      id: true,
      businessId: true,
      paymentMethod: true,
    },
  });

  if (!orderRow) {
    return NextResponse.json(
      { success: false, error: 'Orden de pago no encontrada' },
      { status: 404 },
    );
  }

  const { secretKey, error: keyError } = await resolveCulqiSecretKey(orderRow.businessId);
  if (keyError) return keyError;

  const result = await readCulqiOrder(culqiOrderId, secretKey);
  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: 'No pudimos verificar la orden con Culqi' },
      { status: 502 },
    );
  }

  const { status, paid } = resolveStatus(result.order);
  const authoritativeMethod = resolveCulqiOrderPaymentMethod(result.order?.payment_method);
  const storedMethod = resolveCulqiOrderPaymentMethod(orderRow.paymentMethod);
  const paymentMethod = authoritativeMethod ?? storedMethod;

  if (paid) await mirrorAuthoritativeMethod(orderRow, authoritativeMethod, storedMethod);

  return NextResponse.json({
    success: true,
    status,
    paid,
    paymentMethod,
    message: paid ? PAID_MESSAGE : PENDING_MESSAGE,
  });
}
