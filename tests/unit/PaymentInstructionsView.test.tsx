import { PaymentInstructionsView } from '@/app/[slug]/(app)/components/PaymentInstructionsView';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const { mockVerifyCulqiOrderStatus } = vi.hoisted(() => ({
  mockVerifyCulqiOrderStatus: vi.fn(),
}));

vi.mock('@/shared/payments/paymentApi', () => ({
  verifyCulqiOrderStatus: mockVerifyCulqiOrderStatus,
}));

vi.mock('@/shared/components/ui', () => ({
  AlertSnackbar: () => null,
}));

const INSTRUCTIONS = {
  culqiOrderId: 'ord_culqi_abc123',
  paymentMethod: 'billetera_movil',
  paymentCode: null,
  qrUrl: 'https://example.test/qr.png',
  expirationDate: '2026-11-28T12:00:00.000Z',
};

const ALERT = {
  open: false,
  description: '',
  color: 'primary' as const,
  icon: 'info',
};

function renderView() {
  const onDismiss = vi.fn();
  const onAlertClose = vi.fn();
  render(
    <PaymentInstructionsView
      paymentInstructions={INSTRUCTIONS}
      alert={ALERT}
      onDismiss={onDismiss}
      onAlertClose={onAlertClose}
    />,
  );
  return { onDismiss, onAlertClose };
}

describe('PaymentInstructionsView — honest verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('checks the real order status and reports a confirmed payment', async () => {
    mockVerifyCulqiOrderStatus.mockResolvedValue({
      success: true,
      status: 'paid',
      paid: true,
      paymentMethod: 'billetera_movil',
      message: 'Pago confirmado. La confirmación y el ticket llegarán por correo vía webhook.',
    });
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /verificar pago/i }));

    await waitFor(() => {
      expect(mockVerifyCulqiOrderStatus).toHaveBeenCalledWith({
        culqiOrderId: 'ord_culqi_abc123',
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('order-verification-message').textContent).toContain(
        'Pago confirmado',
      );
    });
  });

  test('does not claim success while Culqi still reports pending', async () => {
    mockVerifyCulqiOrderStatus.mockResolvedValue({
      success: true,
      status: 'pending',
      paid: false,
      paymentMethod: 'billetera_movil',
      message: 'El pago aún no aparece confirmado en Culqi. Vuelve a intentar en unos minutos.',
    });
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /verificar pago/i }));

    await waitFor(() => {
      expect(screen.getByTestId('order-verification-message').textContent).toContain(
        'aún no aparece confirmado',
      );
    });
  });

  test('shows a readable error when verification cannot complete', async () => {
    mockVerifyCulqiOrderStatus.mockRejectedValue(new Error('network down'));
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /verificar pago/i }));

    await waitFor(() => {
      expect(screen.getByTestId('order-verification-message').textContent).toContain(
        'No pudimos verificar',
      );
    });
  });

  test('shows the exact Culqi rail label when the callback provides one', () => {
    render(
      <PaymentInstructionsView
        paymentInstructions={{
          ...INSTRUCTIONS,
          paymentMethod: 'pago_efectivo',
          paymentMethodLabel: 'Banca móvil o internet',
          paymentCode: '1234567890',
          qrUrl: null,
        }}
        alert={ALERT}
        onDismiss={vi.fn()}
        onAlertClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/Banca móvil o internet/i)).toBeTruthy();
  });
});
