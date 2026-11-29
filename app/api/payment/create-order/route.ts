/**
 * =====================================================
 * API: POST /api/payment/create-order
 * Backend: Crear orden de pago en Culqi (async methods)
 * =====================================================
 */

import { resolvePublicBusinessSlug } from '@/core/business/publicSlug';
import { db } from '@/core/database/client';
import { businesses, businessSettings, paymentOrders } from '@/core/database/schema';
import { getBusinessEntitlements } from '@/core/entitlements/getBusinessEntitlements';
import { completeIdempotencyKey, reserveIdempotencyKey } from '@/core/payments/idempotency';
import { hashBuyerIdentity } from '@/core/payments/buyerRateLimitKey';
import { validateAmount } from '@/features/billing/validateAmount';
import { captureEvent } from '@/lib/analytics/capture';
import { AnalyticsEvents } from '@/lib/analytics/taxonomy';
import { logger, toErrorDetail } from '@/lib/logger';
import { checkRateLimitAsync } from '@/lib/rateLimit';
import { setSentryContext } from '@/lib/sentryContext';
import { createClient } from '@/lib/supabase/server';
import { splitFullName } from '@/shared/payments/fullName';
import { decrypt } from '@/utils/crypto';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

/** Guest order creation is unauthenticated: bound it per storefront and buyer. */
const CREATE_ORDER_RATE_LIMIT = { windowMs: 60_000, maxRequests: 10 };

interface CulqiOrderResponse {
  object: string;
  id: string;
  amount: number;
  currency_code: string;
  payment_method: string;
  order_number: string;
  client_details: { email: string; phone?: string; first_name?: string; last_name?: string };
  expiration_date: number; // unix timestamp
  status: string;
  metadata?: Record<string, unknown>;
  cip_code?: string;
  cip_cc_agent?: string;
  cip_cc_user?: string;
  action?: { qr?: { image_url?: string } };
  url_redirect?: string;
  user_message?: string;
  merchant_message?: string;
}

export async function POST(request: Request) {
  try {
    const idempotencyKey = request.headers.get('Idempotency-Key');
    let reservedIdempotencyKey: string | null = null;

    const rawBody = await request.json();

    // 0. Validate Data using Zod
    const { createOrderRequestSchema } = await import('@/features/billing/schemas');
    const validationResult = createOrderRequestSchema.safeParse(rawBody);

    if (!validationResult.success) {
      return NextResponse.json(
        { error: validationResult.error.issues[0]?.message || 'Datos no válidos' },
        { status: 400 },
      );
    }

    const {
      amount,
      currency,
      email,
      phone,
      customerName,
      productId,
      description,
      cartItems,
    } = validationResult.data;

    // ── Business resolution ────────────────────────────────
    // Public checkout sends the storefront slug: the business id is resolved
    // here and the client-supplied one is ignored. Legacy callers without a
    // slug still need a Supabase session and their declared business id.
    const slug = validationResult.data.slug;
    let businessId: string;
    let user: { id: string; email?: string | null } | null = null;

    if (slug) {
      const buyerBucket = hashBuyerIdentity(`email:${email.trim().toLowerCase()}`);
      const rateLimit = await checkRateLimitAsync(
        `create-order:${slug}:${buyerBucket}`,
        CREATE_ORDER_RATE_LIMIT,
      );
      if (!rateLimit.allowed) {
        return NextResponse.json(
          { error: 'Demasiadas órdenes intentadas. Intentá nuevamente en un minuto.' },
          { status: 429 },
        );
      }

      const publicBusiness = await resolvePublicBusinessSlug(slug);
      if (!publicBusiness) {
        return NextResponse.json({ error: 'Tienda no encontrada' }, { status: 404 });
      }
      businessId = publicBusiness.id;
    } else {
      const supabase = await createClient();
      const {
        data: { user: signedInUser },
      } = await supabase.auth.getUser();
      if (!signedInUser) {
        return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
      }
      user = signedInUser;
      businessId = validationResult.data.businessId!;
    }

    // ─── PRICE REVALIDATION (fix-price-tampering) ────────────────
    // When the order is tied to a product or a cart, reject a client-supplied
    // amount that doesn't match the authoritative price(s) from the DB. A cart
    // is authoritative for the reconciliation (R6); a product-less, cart-less
    // order stays generic (no check). The first cart line anchors the check
    // when no top-level productId was sent.
    const revalidationProductId = productId ?? cartItems?.[0]?.id;
    if (revalidationProductId) {
      const priceCheck = await validateAmount({
        productId: revalidationProductId,
        businessId,
        clientAmount: amount,
        cartItems,
      });
      if (!priceCheck.ok) {
        return NextResponse.json({ error: priceCheck.error }, { status: 400 });
      }
    }

    const idempotencyReservation = await reserveIdempotencyKey(idempotencyKey);
    if (
      idempotencyReservation?.type === 'replay' ||
      idempotencyReservation?.type === 'processing'
    ) {
      return idempotencyReservation.response;
    }
    reservedIdempotencyKey = idempotencyReservation?.key ?? null;

    // 🚫 CULQI BLOCK: Verificar si el negocio tiene la pasarela bloqueada
    const [business] = await db
      .select({ culqiBlocked: businesses.culqiBlocked })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1);

    if (business?.culqiBlocked) {
      return NextResponse.json(
        {
          error:
            'Tu pasarela de pagos está bloqueada. Pagá tus multas pendientes en Dashboard > Mis Multas.',
        },
        { status: 403 },
      );
    }

    // 🚫 PLAN CHECK: Verificar que el negocio tiene un plan con pasarela de pagos
    const entitlements = await getBusinessEntitlements(businessId);
    if (!entitlements.hasPaymentGateway) {
      return NextResponse.json(
        {
          error:
            'Tu plan actual no incluye pasarela de pagos. Actualizá tu plan para recibir pagos.',
        },
        { status: 403 },
      );
    }

    // 1. Obtener y descifrar la Secret Key
    const settings = await db.query.businessSettings.findFirst({
      where: eq(businessSettings.businessId, businessId),
      columns: { culqiSecretKey: true },
    });

    if (!settings?.culqiSecretKey) {
      return NextResponse.json(
        { error: 'El negocio no tiene configurada pasarela de pagos' },
        { status: 400 },
      );
    }

    // 🔥 SECURITY: Decrypt and Validate Key Environment
    const culqiSecretKey = decrypt(settings.culqiSecretKey);
    const isProd = process.env.NODE_ENV === 'production';
    const isKeyLive = culqiSecretKey.startsWith('sk_live');

    if (isProd && !isKeyLive) {
      return NextResponse.json(
        { error: 'Configuración inválida: Se requiere una llave de producción (sk_live).' },
        { status: 400 },
      );
    }
    if (!isProd && isKeyLive) {
      return NextResponse.json(
        {
          error: 'Configuración inválida: No se permiten llaves sk_live en entorno de desarrollo.',
        },
        { status: 400 },
      );
    }

    // 2. Build Culqi Order payload
    const orderNumber = `ORD-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date();
    const expirationDate = new Date(now);
    expirationDate.setDate(expirationDate.getDate() + 3);

    const culqiOrderBody: Record<string, unknown> = {
      amount,
      currency_code: currency,
      description: description || `Orden Store Lite - ${orderNumber}`,
      order_number: orderNumber,
      client_details: {
        email,
        ...(phone ? { phone_number: phone } : {}),
        ...splitFullName(customerName),
      },
      // Culqi documents a future timestamp string; sending it as a number
      // risks an invalid_request_error on /v2/orders.
      expiration_date: String(Math.floor(expirationDate.getTime() / 1000)),
      // Checkout needs the order in its creation state so its own confirm call
      // can transition it; official docs require confirm:false here.
      confirm: false,
      ...(productId ? { metadata: { businessId, productId, platform: 'store-lite' } } : {}),
    };

    // 3. Call Culqi API with 15s timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    let culqiResponse: Response;
    let culqiData: CulqiOrderResponse;

    try {
      culqiResponse = await fetch('https://api.culqi.com/v2/orders', {
        signal: controller.signal,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${culqiSecretKey}`,
        },
        body: JSON.stringify(culqiOrderBody),
      });
      clearTimeout(timeout);
      culqiData = await culqiResponse.json();
    } catch (err) {
      clearTimeout(timeout);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const responseStatus = isAbort ? 504 : 502;
      const responseBody = {
        error: isAbort ? 'Timeout al procesar la orden' : 'Error de conexión con la pasarela',
      };
      await completeIdempotencyKey(reservedIdempotencyKey, responseBody, responseStatus);
      return NextResponse.json(responseBody, { status: responseStatus });
    }

    if (!culqiResponse.ok) {
      const responseBody = {
        error: 'Error en Culqi',
        details: culqiData?.user_message || culqiData?.merchant_message || 'Error desconocido',
      };
      await completeIdempotencyKey(reservedIdempotencyKey, responseBody, culqiResponse.status);
      return NextResponse.json(responseBody, { status: culqiResponse.status });
    }

    // 4. Parse payment method from Culqi response
    const paymentMethod = mapCulqiPaymentMethod(culqiData.payment_method);

    // 5. Extract payment details based on method
    const paymentCode = culqiData.cip_code || null;
    const qrUrl = culqiData.action?.qr?.image_url || null;

    // 6. Persist order in database
    const [order] = await db
      .insert(paymentOrders)
      .values({
        businessId,
        culqiOrderId: culqiData.id,
        amount: String(amount / 100),
        currency,
        status: 'pending',
        paymentMethod,
        paymentCode,
        qrUrl,
        buyerEmail: email,
        buyerPhone: phone || null,
        expirationDate,
        metadata: {
          culqiRaw: {
            orderId: culqiData.id,
            orderNumber: culqiData.order_number,
            createdAt: new Date().toISOString(),
          },
          // Durable fulfilment snapshot (R1/A1): the exact validated cart
          // lines, persisted before any paid transition so the webhook flip
          // can fulfil stock even if the charge call never happens. Never
          // aliased into `metadata.productId` (the charge-route binding).
          ...(cartItems !== undefined ? { cartItems } : {}),
        },
      })
      .returning();

    // 7. Return payment instructions
    const responseBody = {
      success: true,
      culqiOrderId: order.culqiOrderId,
      paymentCode: order.paymentCode,
      qrUrl: order.qrUrl,
      expirationDate: order.expirationDate.toISOString(),
    };

    // Fire-and-forget: capture checkout started event
    captureEvent(AnalyticsEvents.CHECKOUT_STARTED, {
      order_id: order.id,
      amount: amount / 100,
      currency,
    }).catch(() => {});

    // Attach user + business context to Sentry for multi-tenant error tracing
    setSentryContext(
      user ? { id: user.id, email: user.email ?? undefined } : { id: 'guest' },
      { id: businessId, plan: entitlements.plan },
    );

    await completeIdempotencyKey(reservedIdempotencyKey, responseBody, 200);
    return NextResponse.json(responseBody);
  } catch (error) {
    logger.error('[payment/create-order] Critical Error:', { error: toErrorDetail(error) });
    return NextResponse.json({ error: 'Error interno procesando la orden' }, { status: 500 });
  }
}

function mapCulqiPaymentMethod(method: string): 'pago_efectivo' | 'billetera_movil' | 'cuotealo' {
  if (method === 'pago_efectivo' || method === 'billetera_movil' || method === 'cuotealo') {
    return method;
  }
  return 'pago_efectivo'; // fallback safe default
}
