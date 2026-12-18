import type { BusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import StorefrontTrustBadge from '@/app/[slug]/(app)/components/StorefrontTrustBadge';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

function makeTrustSignal(overrides: Partial<BusinessTrustScore> = {}): BusinessTrustScore {
  return {
    businessId: 'biz-1',
    businessName: 'Test Business',
    kybVerified: false,
    trustLevel: 'new',
    verifiedComplaints30d: 0,
    incompleteRate30d: 0,
    deactivationRisk: 'none',
    shouldShowBanner: false,
    ...overrides,
  };
}

describe('StorefrontTrustBadge — production mount of BusinessBadge on the storefront', () => {
  it('renders the icon-only verified badge when a trust signal is available', () => {
    render(
      <StorefrontTrustBadge
        trustSignal={makeTrustSignal({ kybVerified: true, trustLevel: 'verified' })}
      />,
    );
    const badge = screen.getByTestId('business-badge-verified');
    expect(badge).toHaveAttribute('aria-label', 'Negocio verificado por Store Lite');
    expect(badge).toHaveAttribute('title', 'Negocio verificado por Store Lite');
  });

  it('renders the icon-only warning badge with the complaint count in the tooltip', () => {
    render(
      <StorefrontTrustBadge
        trustSignal={makeTrustSignal({
          trustLevel: 'warning',
          verifiedComplaints30d: 3,
          deactivationRisk: 'verified_complaints',
        })}
      />,
    );
    const badge = screen.getByTestId('business-badge-warning');
    expect(badge).toHaveAttribute('aria-label', 'Negocio con advertencia');
    expect(badge).toHaveAttribute('title', expect.stringContaining('3 denuncias verificadas'));
  });

  it('renders the icon-only unverified badge beside the verification chip', () => {
    render(<StorefrontTrustBadge trustSignal={makeTrustSignal({ trustLevel: 'unverified' })} />);

    const badge = screen.getByTestId('business-badge-unverified');
    expect(badge).toHaveAttribute('aria-label', 'Negocio sin verificar');
    expect(badge).toHaveAttribute('title', expect.stringContaining('Negocio sin verificar'));
    expect(screen.queryByText('Sin verificar')).toBeNull();
  });

  it('renders nothing when the trust signal is null (flag off → getBusinessTrustScore returns null)', () => {
    render(<StorefrontTrustBadge trustSignal={null} />);
    expect(screen.queryByTestId(/business-badge-/)).not.toBeInTheDocument();
  });
});
