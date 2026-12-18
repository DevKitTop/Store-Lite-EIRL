import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import type { Entitlements, SettingsBusiness } from '../constants';
import { PaymentsConfig } from './PaymentsConfig';

const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

vi.mock('@app/[slug]/(app)/settings/actions', () => ({
  updateCulqiCredentials: vi.fn(),
}));

vi.mock('@app/[slug]/(app)/settings/hooks/useSettingsState', () => ({
  useSnackbarFeedback: () => ({
    feedback: {
      open: false,
      description: '',
      color: 'success',
      icon: 'check_circle',
    },
    showSuccess: vi.fn(),
    showError: vi.fn(),
    close: vi.fn(),
  }),
}));

vi.mock('./CulqiReadinessCheck', () => ({
  default: () => <div data-testid="culqi-readiness" />,
}));

vi.mock('@/shared/components/ui/surfaces/Dialog', () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/shared/components/ui', () => ({
  AlertSnackbar: () => null,
  Button: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Icon: () => null,
  IconButton: () => null,
  TextField: () => null,
}));

const business = {
  id: 'business-1',
  name: 'Test Store',
  slug: 'test-store',
  culqiPublicKey: null,
  hasCulqiSecretKey: false,
} as unknown as SettingsBusiness;

const baseEntitlements: Entitlements = {
  plan: 'lite',
  isActive: true,
  hasPaymentGateway: false,
  maxProducts: 50,
  canImportProducts: false,
  canCustomizeStorefront: false,
  chatEnabled: true,
  dashboardEnabled: false,
  canUseAIAssistant: false,
  maxTeamMembers: 1,
  seoEnabled: false,
  planEndDate: null,
  productCount: 1,
  memberCount: 1,
};

function renderPaymentsConfig(entitlements: Entitlements) {
  return render(
    <PaymentsConfig business={business} entitlements={entitlements} isOwner permissions={[]} />,
  );
}

describe('PaymentsConfig plan gate', () => {
  test('shows current plan names in the Culqi upgrade banner', () => {
    renderPaymentsConfig(baseEntitlements);

    expect(
      screen.getByText(/está disponible en planes Lite Pago o Lite Plus\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Business Pro o superior/)).toBeNull();
  });

  test('gates Culqi settings on hasPaymentGateway instead of the plan name', () => {
    const { unmount } = renderPaymentsConfig({
      ...baseEntitlements,
      plan: 'lite_pago',
      hasPaymentGateway: false,
    });

    expect(screen.getByText('Pasarela de pagos premium')).toBeInTheDocument();
    unmount();

    renderPaymentsConfig({
      ...baseEntitlements,
      plan: 'future_plan',
      hasPaymentGateway: true,
    });

    expect(screen.queryByText('Pasarela de pagos premium')).toBeNull();
    expect(screen.getByText('Pasarela Culqi')).toBeInTheDocument();
  });
});
