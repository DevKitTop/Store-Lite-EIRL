import {
  normalizeCulqiOrderForInstructions,
  resolveCulqiOrderPaymentMethod,
} from '@/core/payments/culqiOrderPaymentMethod';
import { describe, expect, test } from 'vitest';

describe('resolveCulqiOrderPaymentMethod', () => {
  test.each([
    ['pago_efectivo', 'pago_efectivo'],
    ['billetera_movil', 'billetera_movil'],
    ['cuotealo', 'cuotealo'],
  ])('maps the Culqi order method %s to a persisted method', (raw, expected) => {
    expect(resolveCulqiOrderPaymentMethod(raw)).toBe(expected);
  });

  test.each([null, undefined, '', 'card', 'PAGO_EFECTIVO', { payment_method: 'cuotealo' }])(
    'returns null for an unrecognized method %p instead of inventing one',
    (raw) => {
      expect(resolveCulqiOrderPaymentMethod(raw)).toBeNull();
    },
  );
});

describe('normalizeCulqiOrderForInstructions', () => {
  test('accepts the API state field and the payment_code fallback', () => {
    expect(
      normalizeCulqiOrderForInstructions({
        state: 'paid',
        payment_code: '1234567890',
      }),
    ).toMatchObject({ isPaid: true, paymentCode: '1234567890' });
  });

  test('labels banca_movil while keeping pago_efectivo as the canonical method', () => {
    expect(
      normalizeCulqiOrderForInstructions({
        status: 'pending',
        payment_method: 'banca_movil',
        cip_code: '1234567890',
      }),
    ).toMatchObject({
      isPaid: false,
      paymentMethod: 'pago_efectivo',
      paymentMethodLabel: 'Banca móvil o internet',
      paymentCode: '1234567890',
    });
  });

  test('labels agente while keeping pago_efectivo as the canonical method', () => {
    expect(
      normalizeCulqiOrderForInstructions({
        status: 'pending',
        payment_method: 'agente',
        cip_code: '1234567890',
      }),
    ).toMatchObject({
      paymentMethod: 'pago_efectivo',
      paymentMethodLabel: 'Agentes y bodegas',
    });
  });

  test('infers cuotealo from the cuotealo hint when payment_method is absent', () => {
    expect(
      normalizeCulqiOrderForInstructions({
        status: 'pending',
        cuotealo: { url: 'https://culqi.test/cuotealo' },
      }),
    ).toMatchObject({ paymentMethod: 'cuotealo', paymentMethodLabel: null });
  });

  test('reads the top-level QR and parses a numeric-string expiration', () => {
    expect(
      normalizeCulqiOrderForInstructions({
        status: 'pending',
        payment_method: 'billetera_movil',
        qr: { image_url: 'https://culqi.test/qr.png' },
        expiration_date: '1796155800',
      }),
    ).toMatchObject({
      paymentMethod: 'billetera_movil',
      qrUrl: 'https://culqi.test/qr.png',
      expirationDate: new Date(1796155800 * 1000).toISOString(),
    });
  });
});
