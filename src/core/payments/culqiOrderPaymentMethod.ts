// Culqi ORDER payment methods are returned as snake_case strings. Keep the
// translation in ONE place so checkout, webhooks and the charge route cannot
// disagree about what was actually paid.

export type CulqiOrderPaymentMethod =
  | 'pago_efectivo'
  | 'billetera_movil'
  | 'cuotealo';

const ORDER_PAYMENT_METHODS: readonly CulqiOrderPaymentMethod[] = [
  'pago_efectivo',
  'billetera_movil',
  'cuotealo',
];

/**
 * Returns the persisted method only when Culqi supplied a recognised ORDER
 * method. Unknown values are denied instead of being silently stored as a
 * different payment rail.
 */
export function resolveCulqiOrderPaymentMethod(value: unknown): CulqiOrderPaymentMethod | null {
  if (typeof value !== 'string') return null;
  return ORDER_PAYMENT_METHODS.find((method) => method === value) ?? null;
}

export interface CulqiOrderInstructionInput {
  status?: string;
  state?: string;
  payment_method?: unknown;
  cip_code?: string | null;
  payment_code?: string | null;
  expiration_date?: number | string | null;
  action?: { qr?: { image_url: string } };
  qr?: { image_url: string };
  cuotealo?: unknown;
}

export interface CulqiOrderInstructionSummary {
  isPaid: boolean;
  paymentMethod: CulqiOrderPaymentMethod;
  paymentMethodLabel: string | null;
  paymentCode: string | null;
  qrUrl: string | null;
  expirationDate: string | null;
}

const RAW_RAIL_LABELS = new Map<string, string>([
  ['banca_movil', 'Banca móvil o internet'],
  ['bancaMovil', 'Banca móvil o internet'],
  ['agente', 'Agentes y bodegas'],
  ['agentes', 'Agentes y bodegas'],
]);

const CIP_RAIL_VALUES = new Set([
  'banca_movil',
  'bancaMovil',
  'agente',
  'agentes',
  'pagoefectivo',
]);

function resolveRail(raw: unknown): { method: CulqiOrderPaymentMethod; label: string | null } | null {
  if (typeof raw !== 'string') return null;

  const canonical = resolveCulqiOrderPaymentMethod(raw);
  if (canonical) return { method: canonical, label: RAW_RAIL_LABELS.get(raw) ?? null };

  return CIP_RAIL_VALUES.has(raw)
    ? { method: 'pago_efectivo', label: RAW_RAIL_LABELS.get(raw) ?? null }
    : null;
}

function parseExpiration(value: number | string | null | undefined): string | null {
  const seconds = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null;

  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Normalizes both the Checkout callback shape (`status`/`cip_code`) and the
 * order API shape (`state`/`payment_code`) without trusting either for
 * fulfillment. The canonical method stays one of the persisted ORDER rails;
 * the label is display-only and may name the exact rail Culqi reported.
 */
export function normalizeCulqiOrderForInstructions(
  order: CulqiOrderInstructionInput,
): CulqiOrderInstructionSummary {
  const rail = resolveRail(order.payment_method);
  const qrUrl = order.qr?.image_url ?? order.action?.qr?.image_url ?? null;

  let paymentMethod: CulqiOrderPaymentMethod;
  let paymentMethodLabel: string | null;

  if (rail) {
    paymentMethod = rail.method;
    paymentMethodLabel = rail.label;
  } else if (order.cuotealo !== undefined && order.cuotealo !== null) {
    paymentMethod = 'cuotealo';
    paymentMethodLabel = null;
  } else if (qrUrl) {
    paymentMethod = 'billetera_movil';
    paymentMethodLabel = null;
  } else {
    paymentMethod = 'pago_efectivo';
    paymentMethodLabel = null;
  }

  return {
    isPaid: order.status === 'paid' || order.state === 'paid',
    paymentMethod,
    paymentMethodLabel,
    paymentCode: order.cip_code ?? order.payment_code ?? null,
    qrUrl,
    expirationDate: parseExpiration(order.expiration_date),
  };
}
