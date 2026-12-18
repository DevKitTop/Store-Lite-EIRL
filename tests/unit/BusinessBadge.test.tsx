import BusinessBadge from '@/features/business/components/BusinessBadge';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('BusinessBadge', () => {
  const defaultProps = {
    kybVerified: false,
    trustLevel: 'new' as const,
    verifiedComplaints30d: 0,
    incompleteRate30d: 0,
  };

  it('renders an icon-only verified badge with an accessible tooltip', () => {
    render(<BusinessBadge {...defaultProps} kybVerified={true} trustLevel="verified" />);
    const badge = screen.getByTestId('business-badge-verified');
    expect(badge).toHaveAttribute('aria-label', 'Negocio verificado por Store Lite');
    expect(badge).toHaveAttribute('title', 'Negocio verificado por Store Lite');
    expect(screen.queryByText('Negocio Verificado')).not.toBeInTheDocument();
  });

  it('renders an icon-only confiable badge with an accessible tooltip', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="confiable" />);
    const badge = screen.getByTestId('business-badge-confiable');
    expect(badge).toHaveAttribute('aria-label', 'Negocio confiable');
    expect(badge).toHaveAttribute('title', 'Identidad confirmada y sin alertas recientes');
    expect(screen.queryByText('Confiable')).not.toBeInTheDocument();
  });

  it('renders an icon-only new badge without the NUEVO text', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="new" />);
    const badge = screen.getByTestId('business-badge-new');
    expect(badge).toHaveAttribute('aria-label', 'Negocio nuevo');
    expect(badge).toHaveAttribute('title', 'Negocio nuevo: menos de 30 días desde su creación');
    expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
  });

  it('renders an icon-only unverified badge with an accessible tooltip', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="unverified" />);
    const badge = screen.getByTestId('business-badge-unverified');
    expect(badge).toHaveAttribute('aria-label', 'Negocio sin verificar');
    expect(badge).toHaveAttribute(
      'title',
      'Negocio sin verificar: identidad o documentos aún no confirmados',
    );
    expect(screen.queryByText('Sin verificar')).not.toBeInTheDocument();
  });

  it('renders an icon-only warning badge with an accessible tooltip', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="warning" />);
    const badge = screen.getByTestId('business-badge-warning');
    expect(badge).toHaveAttribute('aria-label', 'Negocio con advertencia');
    expect(badge).toHaveAttribute('title', 'Negocio con alertas recientes');
    expect(screen.queryByText('Advertencia')).not.toBeInTheDocument();
  });

  it('renders an icon-only deactivated badge with an accessible tooltip', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="deactivated" />);
    const badge = screen.getByTestId('business-badge-deactivated');
    expect(badge).toHaveAttribute('aria-label', 'Cuenta desactivada');
    expect(badge).toHaveAttribute('title', 'Cuenta desactivada');
    expect(screen.queryByText('Cuenta Desactivada')).not.toBeInTheDocument();
  });

  it('shows complaint count in the warning tooltip when verifiedComplaints30d >= 2', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="warning" verifiedComplaints30d={3} />);
    const badge = screen.getByTestId('business-badge-warning');
    expect(badge).toHaveAttribute(
      'title',
      expect.stringContaining('3 denuncias verificadas en los últimos 30 días'),
    );
  });

  it('keeps the warning tooltip without complaint count when verifiedComplaints30d < 2', () => {
    render(<BusinessBadge {...defaultProps} trustLevel="warning" verifiedComplaints30d={1} />);
    const badge = screen.getByTestId('business-badge-warning');
    expect(badge).toHaveAttribute('title', 'Negocio con alertas recientes');
    expect(badge.getAttribute('title')).not.toContain('denuncia');
  });

  it('applies correct data-testid for each trust level', () => {
    const { rerender } = render(
      <BusinessBadge {...defaultProps} trustLevel="verified" kybVerified={true} />,
    );
    expect(screen.getByTestId('business-badge-verified')).toBeInTheDocument();

    rerender(<BusinessBadge {...defaultProps} trustLevel="confiable" />);
    expect(screen.getByTestId('business-badge-confiable')).toBeInTheDocument();

    rerender(<BusinessBadge {...defaultProps} trustLevel="new" />);
    expect(screen.getByTestId('business-badge-new')).toBeInTheDocument();

    rerender(<BusinessBadge {...defaultProps} trustLevel="unverified" />);
    expect(screen.getByTestId('business-badge-unverified')).toBeInTheDocument();

    rerender(<BusinessBadge {...defaultProps} trustLevel="warning" />);
    expect(screen.getByTestId('business-badge-warning')).toBeInTheDocument();

    rerender(<BusinessBadge {...defaultProps} trustLevel="deactivated" />);
    expect(screen.getByTestId('business-badge-deactivated')).toBeInTheDocument();
  });
});
